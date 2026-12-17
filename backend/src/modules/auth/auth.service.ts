import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../../config/data-source';
import { env } from '../../config/env';
import { User } from '../../entities/user.entity';
import { UserRole } from '../../entities/enums';
import { ConflictError, UnauthorizedError } from '../../utils/errors';
import { LoginInput, RegisterInput, UpdateProfileInput } from './auth.schema';

function sanitizeUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    specialization: user.specialization,
    licenseNumber: user.licenseNumber,
    createdAt: user.createdAt,
  };
}

function signAccessToken(user: User): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    },
  );
}

export async function registerDoctor(input: RegisterInput) {
  const userRepo = AppDataSource.getRepository(User);

  const existing = await userRepo.findOne({ where: { email: input.email } });
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const user = userRepo.create({
    email: input.email,
    passwordHash,
    fullName: input.fullName,
    role: UserRole.DOCTOR,
    specialization: input.specialization ?? null,
    licenseNumber: input.licenseNumber ?? null,
  });

  const saved = await userRepo.save(user);
  const token = signAccessToken(saved);

  return {
    token,
    user: sanitizeUser(saved),
  };
}

export async function loginDoctor(input: LoginInput) {
  const userRepo = AppDataSource.getRepository(User);

  const user = await userRepo.findOne({ where: { email: input.email } });
  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const token = signAccessToken(user);

  return {
    token,
    user: sanitizeUser(user),
  };
}

export async function getProfileById(userId: string) {
  const userRepo = AppDataSource.getRepository(User);
  const user = await userRepo.findOne({ where: { id: userId } });
  if (!user) {
    throw new UnauthorizedError('User not found');
  }
  return sanitizeUser(user);
}

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  const userRepo = AppDataSource.getRepository(User);
  const user = await userRepo.findOne({ where: { id: userId } });
  if (!user) {
    throw new UnauthorizedError('User not found');
  }

  if (input.fullName !== undefined) user.fullName = input.fullName;
  if (input.specialization !== undefined) {
    user.specialization = input.specialization ? input.specialization : null;
  }
  if (input.licenseNumber !== undefined) {
    user.licenseNumber = input.licenseNumber ? input.licenseNumber : null;
  }

  const saved = await userRepo.save(user);
  return sanitizeUser(saved);
}
