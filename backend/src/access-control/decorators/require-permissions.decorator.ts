import { SetMetadata } from '@nestjs/common';
import { PERMISSIONS_KEY } from '../access-control.constants';

/** The caller must hold every listed permission (super-admin always passes). */
export const RequirePermissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);
