import { Request, Response, NextFunction } from 'express';

/**
 * Middleware to restrict access based on IP address
 * Checks if the request comes from an allowed office IP
 */
export const requireOfficeIP = (req: Request, res: Response, next: NextFunction) => {
  try {
    // Get the client IP address
    // Check x-forwarded-for header first (for proxies/load balancers)
    const forwardedFor = req.headers['x-forwarded-for'];
    const clientIP = forwardedFor 
      ? (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor.split(',')[0].trim())
      : req.socket.remoteAddress || req.ip;

    console.log('Client IP:', clientIP);

    // Get allowed IPs from environment variable
    const allowedIPsEnv = process.env.OFFICE_ALLOWED_IPS || '';
    const allowedIPs = allowedIPsEnv.split(',').map(ip => ip.trim()).filter(ip => ip);

    console.log('Allowed IPs:', allowedIPs);

    // If no IPs configured, allow all (for development)
    if (allowedIPs.length === 0) {
      console.warn('Warning: No OFFICE_ALLOWED_IPS configured. Allowing all IPs.');
      return next();
    }

    // Check if client IP matches any allowed IP exactly
    if (allowedIPs.includes(clientIP || '')) {
      return next();
    }

    // Check if client IP is in the same subnet (103.149.61.x)
    if (clientIP) {
      const clientIPParts = clientIP.split('.');
      
      for (const allowedIP of allowedIPs) {
        const allowedIPParts = allowedIP.split('.');
        
        // Check if first 3 octets match (same subnet)
        if (
          clientIPParts.length >= 3 &&
          allowedIPParts.length >= 3 &&
          clientIPParts[0] === allowedIPParts[0] &&
          clientIPParts[1] === allowedIPParts[1] &&
          clientIPParts[2] === allowedIPParts[2]
        ) {
          console.log(`IP ${clientIP} allowed (same subnet as ${allowedIP})`);
          return next();
        }
      }
    }

    // Check for localhost/development IPs
    const localhostIPs = ['127.0.0.1', '::1', '::ffff:127.0.0.1', 'localhost'];
    if (clientIP && localhostIPs.includes(clientIP)) {
      console.log('Localhost IP detected, allowing access');
      return next();
    }

    // IP not allowed
    console.log(`Access denied for IP: ${clientIP}`);
    return res.status(403).json({ 
      error: 'Clock-in/out only allowed from office network',
      clientIP: clientIP // Include for debugging (remove in production if needed)
    });

  } catch (error) {
    console.error('IP restriction error:', error);
    // On error, deny access for security
    return res.status(500).json({ error: 'Unable to verify network location' });
  }
};
