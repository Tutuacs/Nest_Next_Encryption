import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'crypto';
import { promisify } from 'util';

@Injectable()
export class EncryptionService {
  private algorithm = 'aes-256-cbc';
  private secretKey = process.env.ENCRYPTION_KEY || 'my-secret-encryption-key-32-ch';

  async encrypt(text: string): Promise<string> {
    try {
      const iv = randomBytes(16);
      const key = (await promisify(scrypt)(this.secretKey, 'salt', 32)) as Buffer;
      const cipher = createCipheriv(this.algorithm, key, iv);

      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      return `${iv.toString('hex')}:${encrypted}`;
    } catch (error) {
      throw new Error(`Erro ao criptografar: ${error.message}`);
    }
  }

  async decrypt(encryptedText: string): Promise<string> {
    try {
      const [ivHex, encrypted] = encryptedText.split(':');
      
      if (!ivHex || !encrypted) {
        throw new Error('Formato de texto criptografado inválido');
      }

      const iv = Buffer.from(ivHex, 'hex');
      const key = (await promisify(scrypt)(this.secretKey, 'salt', 32)) as Buffer;
      const decipher = createDecipheriv(this.algorithm, key, iv);

      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      throw new Error(`Erro ao descriptografar: ${error.message}`);
    }
  }

  isEncrypted(text: string): boolean {
    const parts = text.split(':');
    return parts.length === 2 && parts[0].length === 32 && /^[0-9a-f]+$/.test(parts[0]);
  }
}
