const jwt = require('jsonwebtoken');

const ROLE_HIERARCHY = { 
  super_admin: 4, 
  admin: 3, 
  manager: 2, 
  employee: 1 
};

function auth(requiredRole = null) {
  return (req, res, next) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer '))
      return res.status(401).json({ error: 'No token provided' });

    const token = header.slice(7);
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      req.user = payload;
      console.log('DEBUG AUTH: Full payload verified:', JSON.stringify(payload));

      if (requiredRole) {
        // Normalize roles to lowercase for comparison
        const userRole = (payload.role || '').toLowerCase();
        const targetRole = requiredRole.toLowerCase();
        
        const userLevel = ROLE_HIERARCHY[userRole] || 0;
        const requiredLevel = ROLE_HIERARCHY[targetRole] || 0;
        
        console.log(`DEBUG AUTH: user="${payload.email}" userRole="${userRole}"(lvl:${userLevel}) requiredRole="${targetRole}"(lvl:${requiredLevel})`);
        
        if (userLevel < requiredLevel) {
          console.log('DEBUG AUTH: Permission denied');
          return res.status(403).json({ error: 'Insufficient permissions' });
        }
      }
      next();
    } catch (err) {
      console.log('DEBUG AUTH: Token verification failed:', err.message);
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
  };
}

module.exports = { auth, ROLE_HIERARCHY };
