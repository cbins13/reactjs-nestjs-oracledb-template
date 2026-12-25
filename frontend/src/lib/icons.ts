/**
 * The single source of icons for the whole app (Lucide).
 *
 * Rules:
 *  - Never import from 'lucide-react' anywhere else. Import from '@/lib/icons'.
 *  - Need a new icon? Re-export it here, ideally under a semantic name
 *    (what it MEANS, not what it looks like) so a redesign is a one-line change.
 *  - Render through <Icon /> (components/ui/icon.tsx) for consistent size/stroke,
 *    or pass className="size-4" when a lucide component is required directly.
 */
export type { LucideIcon } from 'lucide-react';

export {
  // Brand & navigation
  Layers2 as BrandIcon,
  LayoutDashboard as OverviewIcon,
  Users as UsersIcon,
  IdCard as EmployeesIcon,
  KeyRound as RolesIcon,
  ClipboardList as AuditIcon,
  UserCog as ProfileIcon,
  ArrowRight as ArrowRightIcon,
  ArrowUpRight as ArrowUpRightIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  ChevronDown as ChevronDownIcon,
  ChevronUp as ChevronUpIcon,

  // Actions
  Pencil as EditIcon,
  Trash2 as DeleteIcon,
  Power as PowerIcon,
  History as HistoryIcon,
  MoreHorizontal as MoreIcon,
  X as CloseIcon,
  Check as CheckIcon,
  Minus as PartialIcon,
  LogOut as SignOutIcon,
  Eye as ShowIcon,
  EyeOff as HideIcon,
  Columns3 as ColumnsIcon,
  ArrowUp as SortAscIcon,
  ArrowDown as SortDescIcon,
  ArrowUpDown as SortIcon,
  Lock as LockIcon,
  ShieldCheck as SecureIcon,

  // Status (keep in step with components/ui/status.tsx)
  Info as InfoIcon,
  CircleCheck as SuccessIcon,
  TriangleAlert as WarningIcon,
  CircleAlert as ErrorIcon,
  ShieldAlert as NoAccessIcon,
  LoaderCircle as LoadingIcon,

  // Queue & clinic
  Search as SearchIcon,
  RefreshCw as RefreshIcon,
  Clock as WaitingIcon,
  Stethoscope as ServingIcon,
  Ticket as TicketIcon,
  Play as ServeIcon,
  Pause as PauseIcon,
  CirclePause as QueuePausedIcon,
  CirclePlay as QueueActiveIcon,
  CircleCheck as CompleteIcon,
  Undo2 as ReturnIcon,
  ArchiveRestore as RestoreIcon,
  RotateCcw as ResetIcon,
  Ban as VoidIcon,
  Save as SaveIcon,
  Printer as PrintIcon,
  Siren as EmergencyIcon,
  Zap as UrgentIcon,
  Sunrise as MorningIcon,
  Sunset as AfternoonIcon,
  UserRound as StaffIcon,

  // Guidance Office
  HeartHandshake as GuidanceIcon,

  // Theme
  Sun as LightModeIcon,
  Moon as DarkModeIcon,
  Monitor as SystemModeIcon,
} from 'lucide-react';
