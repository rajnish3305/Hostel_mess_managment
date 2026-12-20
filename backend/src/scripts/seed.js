import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { connectDB, disconnectDB } from '../config/db.js';
import { AuditLog, Hostel, Mess, User } from '../models/index.js';
import { ROLES } from '../utils/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const seedEnvSchema = z.object({
  SEED_ADMIN_NAME: z.string().trim().min(2).default('Central Administrator'),
  SEED_ADMIN_EMAIL: z.string().trim().email('SEED_ADMIN_EMAIL must be a valid email'),
  SEED_ADMIN_PASSWORD: z
    .string()
    .min(8, 'SEED_ADMIN_PASSWORD must be at least 8 characters long'),
  DEFAULT_CURRENCY: z.string().trim().length(3).default('INR'),
});

const INITIAL_HOSTELS = [
  {
    hostel: {
      name: 'Hostel A',
      code: 'HA',
      type: 'boys',
      capacity: 250,
      address: 'North Campus Block A',
    },
    mess: {
      name: 'Mess A',
      code: 'MA',
      capacity: 180,
      defaultMonthlyFeePaise: 350000,
      defaultDailyMealRatePaise: 12500,
      annualDays: 200,
      defaultAnnualFeePaise: 2500000,
    },
  },
  {
    hostel: {
      name: 'Hostel B',
      code: 'HB',
      type: 'boys',
      capacity: 250,
      address: 'North Campus Block B',
    },
    mess: {
      name: 'Mess B',
      code: 'MB',
      capacity: 180,
      defaultMonthlyFeePaise: 350000,
      defaultDailyMealRatePaise: 12500,
      annualDays: 200,
      defaultAnnualFeePaise: 2500000,
    },
  },
  {
    hostel: {
      name: 'Hostel C',
      code: 'HC',
      type: 'girls',
      capacity: 250,
      address: 'South Campus Block C',
    },
    mess: {
      name: 'Mess C',
      code: 'MC',
      capacity: 180,
      defaultMonthlyFeePaise: 350000,
      defaultDailyMealRatePaise: 12500,
      annualDays: 200,
      defaultAnnualFeePaise: 2500000,
    },
  },
  {
    hostel: {
      name: 'Hostel D',
      code: 'HD',
      type: 'girls',
      capacity: 250,
      address: 'South Campus Block D',
    },
    mess: {
      name: 'Mess D',
      code: 'MD',
      capacity: 180,
      defaultMonthlyFeePaise: 350000,
      defaultDailyMealRatePaise: 12500,
      annualDays: 200,
      defaultAnnualFeePaise: 2500000,
    },
  },
];

const runSeed = async () => {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid seed environment variables:');
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }

  const {
    SEED_ADMIN_NAME,
    SEED_ADMIN_EMAIL,
    SEED_ADMIN_PASSWORD,
    DEFAULT_CURRENCY,
  } = parsed.data;

  const summary = {
    hostelsCreated: 0,
    hostelsExisting: 0,
    messesCreated: 0,
    messesExisting: 0,
    adminCreated: false,
    adminExisting: false,
  };

  await connectDB();

  for (const entry of INITIAL_HOSTELS) {
    let hostel = await Hostel.findOne({ code: entry.hostel.code });
    if (!hostel) {
      hostel = await Hostel.create({
        ...entry.hostel,
        currency: DEFAULT_CURRENCY.toUpperCase(),
      });
      summary.hostelsCreated += 1;
      console.log(`Created hostel: ${hostel.name} (${hostel.code})`);
    } else {
      summary.hostelsExisting += 1;
      console.log(`Hostel exists:  ${hostel.name} (${hostel.code})`);
    }

    let mess = await Mess.findOne({ code: entry.mess.code });
    if (!mess) {
      mess = await Mess.create({
        ...entry.mess,
        hostelId: hostel._id,
      });
      summary.messesCreated += 1;
      console.log(`Created mess:   ${mess.name} (${mess.code}) -> ${hostel.code}`);
    } else {
      summary.messesExisting += 1;
      console.log(`Mess exists:    ${mess.name} (${mess.code}) -> ${hostel.code}`);
    }
  }

  const normalizedEmail = SEED_ADMIN_EMAIL.toLowerCase();
  let admin = await User.findOne({ email: normalizedEmail });
  if (!admin) {
    const passwordHash = await User.hashPassword(SEED_ADMIN_PASSWORD);
    admin = await User.create({
      fullName: SEED_ADMIN_NAME,
      email: normalizedEmail,
      passwordHash,
      role: ROLES.CENTRAL_ADMIN,
      hostelId: null,
      messId: null,
    });
    summary.adminCreated = true;
    console.log(`Created central admin: ${admin.email}`);
  } else {
    summary.adminExisting = true;
    console.log(`Central admin exists:  ${admin.email} (password unchanged)`);
  }

  const createdAny =
    summary.hostelsCreated > 0 ||
    summary.messesCreated > 0 ||
    summary.adminCreated;

  if (createdAny) {
    await AuditLog.create({
      actorId: null,
      actorRole: 'system',
      action: 'SEED_INITIALIZED',
      entityType: 'System',
      summary: 'Initial hostels, messes, and central admin seeded via CLI',
      metadata: summary,
    });
    console.log('Recorded SEED_INITIALIZED audit log entry.');
  } else {
    console.log('Database already initialized; no new records or audit logs created.');
  }

  console.log('\nSeed Summary:', JSON.stringify(summary, null, 2));
};

runSeed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
