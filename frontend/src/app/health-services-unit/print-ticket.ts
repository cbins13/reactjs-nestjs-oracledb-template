import type { SavedTicket } from './kiosk-issuance';

export const FACILITY = 'Health Services Unit';
export const WAITING_INSTRUCTIONS =
  'Please wait for your ticket number to be called.';
export const VALIDITY_NOTICE =
  'Please note: Your ticket is valid for one hour only. Please get a new one once expired.';

const dateTimeFormat = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatTicketTime(date: Date) {
  return dateTimeFormat.format(date);
}

export function printTicket(
  ticket: SavedTicket & { priority?: 'URGENT' | 'EMERGENCY' },
  onFinish: () => void,
) {
  const frame = document.createElement('iframe');
  frame.title = 'Thermal ticket';
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText =
    'position:fixed;bottom:0;right:0;width:0;height:0;border:0';
  document.body.append(frame);

  let deadline: number | undefined;
  function removeFrame() {
    window.clearTimeout(deadline);
    frame.remove();
    onFinish();
  }

  try {
    const page = frame.contentDocument;
    const printer = frame.contentWindow;
    if (!page || !printer) throw new Error('Print frame unavailable.');

    page.title = `${FACILITY} · ${ticket.ticket}`;
    page.documentElement.lang = 'en';
    const style = page.createElement('style');
    style.textContent = `
      @page { margin: 0; }
      body { box-sizing: border-box; width: 75mm; max-width: 100%; margin: 0 auto; padding: 4mm;
        color: #000; background: #fff; text-align: center; font: 11pt system-ui, sans-serif; }
      p { margin: 2mm 0; } .code { font-size: 24pt; font-weight: 800; overflow-wrap: anywhere; }
      .status { border-block: 1px dashed; margin: 3mm 0; padding: 2mm 0; font-weight: 700; }
      .notice { font-size: 9pt; }
    `;
    page.head.append(style);

    const lines = [
      [FACILITY, ''],
      ...(ticket.priority ? [[ticket.priority, 'status']] : []),
      [ticket.ticket, 'code'],
      [`${ticket.userType} · ${ticket.queueType}`, ''],
      [formatTicketTime(ticket.displayTime), ''],
      ['WAITING', 'status'],
      [WAITING_INSTRUCTIONS, ''],
      [VALIDITY_NOTICE, 'notice'],
    ];
    for (const [value, className] of lines) {
      const line = page.createElement('p');
      line.textContent = value;
      line.className = className;
      page.body.append(line);
    }

    printer.addEventListener('afterprint', removeFrame, { once: true });
    deadline = window.setTimeout(removeFrame, 120_000);
    printer.focus();
    printer.print();
  } catch (error) {
    removeFrame();
    throw error;
  }
}
