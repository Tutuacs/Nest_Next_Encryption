import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { LoginDto, RegisterDto } from '../Validation';
import * as bcrypt from 'bcrypt';
import { EncryptionService } from 'src/encryption/encryption.service';

@Injectable()
export class AuthFunctionsService extends PrismaService {
  constructor(private readonly encryptionService: EncryptionService) {
    super();
  }

  async findLogin(login: LoginDto) {
    // Criptografa o email para buscar no banco
    const encryptedEmail = await this.encryptionService.encrypt(login.email);

    const profile = await this.profile.findFirst({
      where: {
        email: encryptedEmail,
      },
      select: {
        id: true,
        email: true,
        name: true,
        password: true,
        role: true,
      },
    });
    if (profile && (await bcrypt.compare(login.password, profile.password!))) {
      // Descriptografa o email antes de retornar
      const decryptedEmail = await this.encryptionService.decrypt(profile.email);
      
      return {
        id: profile.id,
        email: decryptedEmail,
        role: profile.role,
        name: profile.name,
      };
    } else {
      throw new UnauthorizedException('Usuário ou senha incorretos');
    }
  }

  async register(register: RegisterDto) {
    // Criptografa o email antes de verificar
    const encryptedEmail = await this.encryptionService.encrypt(register.email);
    
    const profile = await this.existProfileEmail(encryptedEmail);
    if (profile) {
      throw new ConflictException('Email já cadastrado');
    }
    
    const createdProfile = await this.profile.create({
      data: {
        email: encryptedEmail, // Armazena email criptografado
        name: register.name,
        password: await bcrypt.hash(register.password, 10),
        role: register.role,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    // Descriptografa o email antes de retornar
    const decryptedEmail = await this.encryptionService.decrypt(createdProfile.email);

    return {
      id: createdProfile.id,
      name: createdProfile.name,
      email: decryptedEmail,
      role: createdProfile.role,
    };
  }

  async profileInfo(id: string) {
    const profile = await this.profile.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (profile) {
      // Descriptografa o email antes de retornar
      const decryptedEmail = await this.encryptionService.decrypt(profile.email);
      
      return {
        id: profile.id,
        name: profile.name,
        email: decryptedEmail,
        role: profile.role,
      };
    }

    return null;
  }
}
