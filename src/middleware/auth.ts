import { Request, Response, NextFunction } from 'express';
import { verifyJwt } from '../utils/jwt';
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  console.log('🔐 Auth middleware - checking token for:', req.path);
  const header = req.headers.authorization;
  
  if (!header?.startsWith('Bearer ')) {
    console.log('❌ No Bearer token found');
    return res.status(401).json({error:'Missing token'});
  }
  
  try {
    const token = header.slice(7);
    console.log('🎫 Token received (first 20 chars):', token.substring(0, 20) + '...');
    const decoded = verifyJwt(token);
    (req as any).user = decoded;
    console.log('✅ Token verified for user:', decoded);
    next();
  } catch (error) {
    console.log('❌ Token verification failed:', error);
    res.status(401).json({error:'Invalid token'});
  }
}