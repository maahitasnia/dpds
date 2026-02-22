import { Router } from 'express';
import { prisma } from '../db/prisma';
import { verify, hash } from '../utils/passwords';
import { signJwt } from '../utils/jwt';

const router = Router();

// Create pre-defined employees (run this once)
router.post('/setup-employees', async (req, res) => {
  const employees = [
    { 
      employeeId: 'emp001', 
      email: 'john@company.com', 
      name: 'John Doe', 
      password: 'JohnSecure123!',
      role: 'REGULAR',
      position: 'Senior Developer',
      department: 'Engineering Team',
      joinDate: new Date('2022-03-15')
    },
    { 
      employeeId: 'emp002', 
      email: 'jane@company.com', 
      name: 'Jane Smith', 
      password: 'JaneSecure456@',  
      role: 'PROJECT',
      position: 'Project Manager',
      department: 'Project Management',
      joinDate: new Date('2021-06-10')
    },
    { 
      employeeId: 'emp003', 
      email: 'mike@company.com', 
      name: 'Mike Johnson', 
      password: 'MikeSecure789#',
      role: 'REGULAR',
      position: 'Frontend Developer',
      department: 'Engineering Team',
      joinDate: new Date('2023-01-20')
    }
  ];

  for (const emp of employees) {
    await prisma.user.upsert({
      where: { employeeId: emp.employeeId },
      update: {
        role: emp.role,
        email: emp.email,
        name: emp.name,
        position: emp.position,
        department: emp.department,
        joinDate: emp.joinDate,
        passwordHash: await hash(emp.password)
      },
      create: { 
        employeeId: emp.employeeId, 
        email: emp.email, 
        name: emp.name, 
        passwordHash: await hash(emp.password),
        role: emp.role,
        position: emp.position,
        department: emp.department,
        joinDate: emp.joinDate
      }
    });
  }
  
  res.json({ success: true, message: 'Employees created/updated successfully' });
});

// ... [lines 1-65 stay the same] ...

// Employee login (with debug logs)  ← REPLACE FROM HERE
router.post('/login', async (req, res) => {
  console.log('1️⃣ LOGIN REQUEST BODY:', req.body);  // ← ADD THIS
  
  const { employeeId, password } = req.body;
  
  console.log('2️⃣ Looking for user:', employeeId);  // ← ADD THIS
  const user = await prisma.user.findUnique({ where: { employeeId } });
  console.log('3️⃣ User found:', user ? user.name : 'NO USER');  // ← ADD THIS
  
  if (!user) {
    console.log('❌ User not found');  // ← ADD THIS
    return res.status(401).json({ error: 'Invalid employee ID or password' });
  }
  
  console.log('4️⃣ Verifying password...');  // ← ADD THIS
  const passwordValid = await verify(password, user.passwordHash);
  console.log('5️⃣ Password valid:', passwordValid);  // ← ADD THIS
  
  if (!passwordValid) {
    console.log('❌ Wrong password');  // ← ADD THIS
    return res.status(401).json({ error: 'Invalid employee ID or password' });
  }
  
  const token = signJwt({ 
    uid: user.id, 
    employeeId: user.employeeId, 
    name: user.name,
    role: user.role
  });
  
  console.log('✅ Login successful for:', user.name);  // ← ADD THIS
  
  res.json({ 
    success: true,
    token, 
    user: { 
      id: user.id, 
      employeeId: user.employeeId,
      name: user.name, 
      email: user.email,
      role: user.role
    } 
  });
});  // ← TO HERE

export default router;