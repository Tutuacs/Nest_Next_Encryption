import { Controller, Get } from '@nestjs/common';
import { EncryptionService } from './encryption/encryption.service';
import { PrismaService } from './prisma/prisma.service';

@Controller()
export class AppController {
  constructor(
    private readonly encryptionService: EncryptionService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async getRoot() {
    return {
      message: 'API de Autenticação com Criptografia de Email',
      endpoints: {
        encryptedEmail: '/encrypted-email - Mostra emails criptografados do banco',
        decryptedEmail: '/decrypted-email - Mostra emails descriptografados do banco',
      },
    };
  }

  @Get('encrypted-email')
  async getEncryptedEmails() {
    const profiles = await this.prisma.profile.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
      take: 10,
    });

    return {
      message: 'Emails armazenados no banco de dados (criptografados)',
      count: profiles.length,
      data: profiles.map((profile) => ({
        id: profile.id,
        name: profile.name,
        email: profile.email,
        role: profile.role,
        isCriptografado: this.encryptionService.isEncrypted(profile.email),
      })),
      explanation: 'Os emails mostrados acima estão no formato criptografado como são armazenados no banco de dados.',
    };
  }

  @Get('decrypted-email')
  async getDecryptedEmails() {
    // Busca todos os perfis do banco
    const profiles = await this.prisma.profile.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
      take: 10,
    });

    // Descriptografa os emails
    const decryptedProfiles = await Promise.all(
      profiles.map(async (profile) => {
        let decryptedEmail = profile.email;
        
        try {
          // Tenta descriptografar se estiver criptografado
          if (this.encryptionService.isEncrypted(profile.email)) {
            decryptedEmail = await this.encryptionService.decrypt(profile.email);
          }
        } catch (error) {
          decryptedEmail = `Erro ao descriptografar: ${error.message}`;
        }

        return {
          id: profile.id,
          name: profile.name,
          emailCriptografado: profile.email,
          emailDescriptografado: decryptedEmail,
          role: profile.role,
        };
      }),
    );

    return {
      message: 'Emails descriptografados para visualização',
      count: decryptedProfiles.length,
      data: decryptedProfiles,
      explanation: 'Os emails foram descriptografados para mostrar os valores originais.',
    };
  }

  @Get('test-encryption')
  async testEncryption() {
    const testEmail = 'teste@exemplo.com';
    
    // Criptografa
    const encrypted = await this.encryptionService.encrypt(testEmail);
    
    // Descriptografa
    const decrypted = await this.encryptionService.decrypt(encrypted);

    return {
      message: 'Teste de criptografia',
      original: testEmail,
      encrypted: encrypted,
      decrypted: decrypted,
      success: testEmail === decrypted,
      encryptionDetails: {
        algorithm: 'AES-256-CBC',
        ivLength: '16 bytes (32 caracteres hex)',
        format: 'iv:dadosCriptografados',
      },
    };
  }
}
