// Pone la contraseña de una cuenta (soporte, 17/12). La contraseña se escribe al correrlo, no va en el código.
// Uso (desde apps/web): set -a; source .env; set +a; node scripts/set-password.mjs correo@ejemplo.com
import { createClient } from '@supabase/supabase-js';
import readline from 'node:readline';

const email = (process.argv[2] ?? '').trim().toLowerCase();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!email || !url || !key) {
  console.error('Falta el correo o las variables NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY.');
  process.exit(1);
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl._writeToOutput = (s) => {
    if (s.includes(question)) process.stdout.write(s);
  };
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    })
  );
}

const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

let user = null;
for (let page = 1; !user; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  user = data.users.find((u) => u.email?.toLowerCase() === email) ?? null;
  if (data.users.length < 1000) break;
}
if (!user) {
  console.error(`No hay cuenta con ${email}.`);
  process.exit(1);
}

const password = await ask('Contraseña nueva (no se ve al escribir): ');
const repeat = await ask('Repítela: ');
if (password.length < 12) {
  console.error('Mínimo 12 caracteres, como en la plataforma.');
  process.exit(1);
}
if (password !== repeat) {
  console.error('No coinciden.');
  process.exit(1);
}

const { error } = await admin.auth.admin.updateUserById(user.id, { password });
if (error) {
  console.error(`Supabase no la aceptó: ${error.message}`);
  process.exit(1);
}
console.log(`Listo: ${email} ya entra con la contraseña nueva.`);
