import { SetMetadata } from '@nestjs/common';
import { ACCOUNT_TYPE_KEY } from '../constants/metadata-keys.constant';

/** Routes default to organisation users; platform routes declare `admin`; `any` lets either kind of signed-in account in. */
export const AccountType = (type: 'user' | 'admin' | 'any') => SetMetadata(ACCOUNT_TYPE_KEY, type);
