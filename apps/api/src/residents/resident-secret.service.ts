import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { decryptSecret, encryptSecret } from '@growthplug-care/shared-utils';

/** Encrypts the NHS number at rest with the app's ENCRYPTION_SECRET. A number that cannot be read comes back as null. */
@Injectable()
export class ResidentSecretService {
  private readonly logger = new Logger(ResidentSecretService.name);

  constructor(private readonly config: ConfigService) {}

  encrypt(digits: string): string {
    return encryptSecret(digits, this.key());
  }

  decrypt(stored: string | null | undefined): string | null {
    if (!stored) return null;
    try {
      return decryptSecret(stored, this.key());
    } catch {
      this.logger.warn('A stored NHS number could not be decrypted.');
      return null;
    }
  }

  private key(): string {
    return this.config.getOrThrow<string>('ENCRYPTION_SECRET');
  }
}
