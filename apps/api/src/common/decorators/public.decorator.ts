import { SetMetadata } from '@nestjs/common';
import { PUBLIC_ROUTE_KEY } from '../constants/metadata-keys.constant';

/** Opts a route out of authentication. Needs a stated reason in review. */
export const Public = () => SetMetadata(PUBLIC_ROUTE_KEY, true);
