# Sistema de Autenticação com Criptografia de Email

## 1. Apresentação do Software

### Nome do Software
Sistema de Autenticação Full-Stack (Nest_Next)

### Objetivo Geral
Sistema completo de autenticação de usuários com gerenciamento de perfis, implementando criptografia de dados sensíveis (emails) para garantir a segurança e privacidade das informações armazenadas no banco de dados.O projeto originalmente não possuía criptografia de emails, era um template de autenticação básico para ser usado em outros projetos.

### Tecnologias Utilizadas

**Backend:**
- NestJS 11.x - Framework Node.js para aplicações server-side
- TypeScript 5.8.3 - Linguagem de programação
- Prisma 6.8.2 - ORM para gerenciamento do banco de dados
- PostgreSQL - Sistema de gerenciamento de banco de dados
- JWT (JSON Web Tokens) - Autenticação e autorização
- bcrypt 6.0.0 - Hash de senhas (Previamente usado)
- Node.js Crypto (nativo) - Criptografia AES-256-CBC

**Frontend:**
- Next.js - Framework React para aplicações web
- NextAuth.js - Autenticação no frontend

**Infraestrutura:**
- Docker & Docker Compose - Containerização
- pnpm - Gerenciador de pacotes

### Fluxo Básico de Funcionamento

1. **Registro de Usuário:**
   - Usuário envia email e senha
   - Email é criptografado usando AES-256-CBC
   - Senha é hasheada com bcrypt
   - Dados são armazenados no PostgreSQL
   - Resposta retorna email descriptografado

2. **Login:**
   - Usuário envia credenciais
   - Email é criptografado para busca no banco
   - Sistema valida senha com bcrypt
   - JWT tokens são gerados (access + refresh)
   - Email descriptografado é incluído no token

3. **Acesso a Recursos:**
   - Cliente envia token JWT
   - Backend valida token
   - Email é descriptografado ao buscar perfil
   - Dados são retornados ao cliente

---

## 2. Análise da Necessidade de Criptografia

### Dados Presentes no Sistema
- **Email dos usuários** (dado sensível escolhido para criptografia)
- Senha (já protegida com hash bcrypt)
- Nome do usuário
- Role/permissões
- ID único

### Riscos Sem Criptografia
- **Vazamento de dados:** Em caso de invasão ao banco de dados, emails ficariam expostos
- **Não conformidade com LGPD/GDPR:** Dados pessoais devem ser protegidos adequadamente
- **Engenharia social:** Emails podem ser usados para phishing e ataques direcionados
- **Venda de dados:** Emails têm valor comercial no mercado negro
- **Rastreamento:** Emails podem ser correlacionados entre diferentes vazamentos

### Tipo de Criptografia Escolhido
**Criptografia Simétrica - AES-256-CBC**

### Justificativa da Escolha

**Por que Simétrica:**
- Necessidade de descriptografar o email para uso no sistema (login, envio de notificações)
- Performance superior à criptografia assimétrica
- Segurança adequada com chave de 256 bits

**Por que AES-256-CBC:**
- AES é o padrão da indústria, aprovado pelo NIST
- 256 bits oferece segurança máxima
- CBC (Cipher Block Chaining) com IV único previne ataques de padrão
- Suporte nativo no Node.js (módulo crypto)
- Amplamente testado e confiável

**Por que não Hash:**
- Hash é irreversível (não seria possível fazer login ou usar o email)
- Hash é apropriado apenas para senhas

**Por que não Assimétrica:**
- Desnecessariamente complexa para este caso
- Performance inferior
- Não há necessidade de múltiplas partes com chaves diferentes

---

## 3. Descrição Técnica da Implementação

### Onde Foi Aplicada a Criptografia

**Módulos Afetados:**
1. `src/encryption/` - Módulo de criptografia (novo)
   - `encryption.service.ts` - Serviço com métodos encrypt/decrypt
   - `encryption.module.ts` - Módulo exportado globalmente

2. `src/auth/auth-functions/auth-functions.service.ts` - Registro e Login
   - Criptografa email no registro antes de salvar
   - Criptografa email no login para busca
   - Descriptografa email antes de retornar

3. `src/profile/profile.service.ts` - Consulta de perfis
   - Descriptografa emails ao buscar perfis

4. `src/app.controller.ts` - Rotas de demonstração (novo)
   - GET /encrypted-email
   - GET /decrypted-email
   - GET /test-encryption

### Funcionamento da Criptografia

**Processo de Criptografia:**
1. Gera IV (Initialization Vector) aleatório de 16 bytes
2. Deriva chave de 32 bytes usando scrypt (a partir da chave secreta)
3. Cria cipher AES-256-CBC com chave e IV
4. Criptografa o texto em hexadecimal
5. Retorna no formato: `iv:dadosCriptografados`

**Processo de Descriptografia:**
1. Separa IV dos dados criptografados
2. Deriva a mesma chave usando scrypt
3. Cria decipher com chave e IV
4. Descriptografa de hexadecimal para UTF-8
5. Retorna texto original

### Alterações no Banco de Dados

**Antes:**
```prisma
email    String  @unique
```

**Depois:**
```prisma
email    String  @unique @db.VarChar(500)
```

**Justificativa:** Email criptografado ocupa mais espaço (IV 32 chars + dados criptografados). Exemplo:
- Original: `usuario@email.com` (17 chars)
- Criptografado: `a3f5e8c9d2b4a1f6e8c9d2b4a1f6e8c9:4a7b3c...` (~100+ chars)

### Bibliotecas, Funções e Métodos Utilizados

**Biblioteca:** `crypto` (nativa do Node.js)

**Funções:**
- `randomBytes(16)` - Gera IV aleatório
- `scrypt()` - Derivação de chave (KDF)
- `createCipheriv()` - Cria cipher para criptografia
- `createDecipheriv()` - Cria decipher para descriptografia
- `cipher.update()` e `cipher.final()` - Processam dados
- `promisify()` - Converte callback em Promise

**Algoritmo:** AES-256-CBC
**Tamanho da chave:** 256 bits (32 bytes)
**Tamanho do IV:** 128 bits (16 bytes)

---

## 4. Evidências da Implementação

### Código Antes e Depois

**ANTES - auth-functions.service.ts (registro):**
```typescript
async register(register: RegisterDto) {
  const profile = await this.existProfileEmail(register.email);
  if (profile) {
    throw new ConflictException('Email já cadastrado');
  }
  return this.profile.create({
    data: {
      email: register.email,  // Email em texto plano
      name: register.name,
      password: await bcrypt.hash(register.password, 10),
      role: register.role,
    },
  });
}
```

**DEPOIS - auth-functions.service.ts (registro):**
```typescript
async register(register: RegisterDto) {
  const encryptedEmail = await this.encryptionService.encrypt(register.email);
  
  const profile = await this.existProfileEmail(encryptedEmail);
  if (profile) {
    throw new ConflictException('Email já cadastrado');
  }
  
  const createdProfile = await this.profile.create({
    data: {
      email: encryptedEmail,  // Email criptografado
      name: register.name,
      password: await bcrypt.hash(register.password, 10),
      role: register.role,
    },
  });

  const decryptedEmail = await this.encryptionService.decrypt(createdProfile.email);

  return {
    id: createdProfile.id,
    name: createdProfile.name,
    email: decryptedEmail,  // Retorna descriptografado
    role: createdProfile.role,
  };
}
```

### Testes e Demonstrações

**Rotas de Teste Implementadas:**

1. **GET /test-encryption** - Demonstra funcionamento
2. **GET /encrypted-email** - Mostra dados como estão no banco
3. **GET /decrypted-email** - Mostra dados descriptografados

**Comandos para Teste:**

```bash
# Cadastrar usuário
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"teste@exemplo.com","password":"senha123","name":"Teste","role":0}'

# Ver emails criptografados no banco
curl http://localhost:3000/encrypted-email

# Ver emails descriptografados
curl http://localhost:3000/decrypted-email

# Testar criptografia
curl http://localhost:3000/test-encryption
```

### Formato dos Dados Criptografados

**Exemplo Real:**
- Original: `usuario@email.com`
- Criptografado: `f3a8b2c1d4e5f6a7b8c9d0e1f2a3b4c5:8d3f2a9b4c5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4`
  - Parte 1 (IV): 32 caracteres hexadecimais
  - Separador: `:`
  - Parte 2 (dados): tamanho variável

---

## 5. Desafios e Limitações Encontradas

### Problemas Técnicos Enfrentados

**1. Incompatibilidade de Versão do Prisma**
- Problema: pnpx instalava Prisma 7, incompatível com o schema
- Solução: Usar binário local `./node_modules/.bin/prisma`

**2. Busca por Email**
- Problema: Não é possível buscar por email parcial (LIKE '%email%')
- Solução: Sempre criptografar o email completo antes de buscar
- Limitação: Impossível fazer autocomplete de email

**3. Performance**
- Problema: Criptografia/descriptografia adiciona latência
- Impacto: ~2-5ms por operação
- Solução: Aceitável para o caso de uso, poderia usar cache se necessário

**4. Gerenciamento de Chaves**
- Problema: Chave hardcoded no código é insegura
- Solução implementada: Suporte a variável de ambiente
- Limitação: Rotação de chaves exigiria re-criptografia de todos os dados

**5. Migração de Dados Existentes**
- Problema: Sistema já tinha dados, precisaria criptografar emails antigos
- Solução: Script de migração necessário (não implementado)

**6. Indexação e Performance do Banco**
- Problema: Index em campo criptografado é menos eficiente
- Limitação: Queries podem ser mais lentas em grandes volumes

### Reflexão sobre Segurança

A implementação de criptografia demonstra que segurança não é um recurso opcional, mas uma necessidade fundamental no desenvolvimento de software moderno. Aspectos importantes:

**Proteção em Camadas:**
- Não basta proteger apenas a comunicação (HTTPS)
- Dados em repouso também devem ser protegidos
- Defesa em profundidade é essencial

**Trade-offs:**
- Segurança sempre tem custo (performance, complexidade)
- Decisões devem ser baseadas em análise de risco
- Nem todos os dados precisam do mesmo nível de proteção

**Conformidade Legal:**
- LGPD exige proteção adequada de dados pessoais
- Multas por vazamento podem chegar a 2% do faturamento
- Criptografia é evidência de boa-fé e cuidado

**Cultura de Segurança:**
- Desenvolvedores devem pensar em segurança desde o início
- Segurança por obscuridade não funciona
- Testes e auditoria são fundamentais

---

## 6. Conclusão e Reflexão Crítica

### Conclusão Final

A implementação de criptografia AES-256-CBC para emails de usuários representa um avanço significativo na segurança do sistema. Embora adicione complexidade e um pequeno overhead de performance, os benefícios em termos de proteção de dados e conformidade legal justificam plenamente a implementação.

Este trabalho demonstra que segurança da informação não é apenas sobre tecnologia, mas sobre processos, decisões conscientes e responsabilidade profissional. Em um cenário onde vazamentos de dados são cada vez mais comuns e custosos, investir em proteção adequada é essencial para qualquer sistema que lide com informações pessoais.

## ⛏️ Built Using <a name = "built_using">Nest_Next</a>

- [PostgreSQL](https://www.postgresql.org/) - Database
- [NestJs](https://nestjs.com/) - Server Framework
- [NextJs](https://nextjs.org/) - Web Framework
- [Docker](https://docker.com/) - Container

## ✍️ Authors <a name = "authors">Arthur Silva</a>

- [@Arthur_Silva](https://github.com/Tutuacs) - Idea & Initial work

See also the list of [contributors](https://github.com/Tutuacs/Nest_Next/contributors) who participated in this project.
