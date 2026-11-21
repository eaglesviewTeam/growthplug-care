import { SetMetadata } from '@nestjs/common';
import { ACCOUNT_TYPE_KEY } from '../constants/metadata-keys.constant';

/** Routes default to organisation users; platform routes declare `admin`. */
export const AccountType = (type: 'user' | 'admin') => SetMetadata(ACCOUNT_TYPE_KEY, type);
