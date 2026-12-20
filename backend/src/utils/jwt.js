import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const JWT_ALGORITHM = 'HS256';

export const signAccessToken = (user) => {
  const payload = {
    sub: String(user._id),
    role: user.role,
    hostelId: user.hostelId ? String(user.hostelId._id || user.hostelId) : null,
    messId: user.messId ? String(user.messId._id || user.messId) : null,
    tv: user.tokenVersion ?? 0,
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    expiresIn: env.JWT_EXPIRES_IN,
  });
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: [JWT_ALGORITHM],
  });
};
