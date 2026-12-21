const COMMON_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '0987654321',
  '12345678910',
  '11111111',
  '1111111111',
  '00000000',
  '0000000000',
  'password',
  'password123',
  'password1234',
  'qwerty12',
  'qwerty1234',
  'qwerty12345',
  'qwertyuiop',
  'admin123',
  'admin12345',
  'admin123456',
  'letmein123',
  'welcome123',
  'iloveyou123',
  'passw0rd123',
  'abc1234567',
  'abcdefghij',
  'karniacademy',
  'karni123',
  'karni12345',
  'student1',
  'student123',
  'teacher1',
  'teacher123',
  'changeme123',
  'test123456',
  '1234512345',
  '9876543210',
  '1231231231',
  'aaaaaa1111',
  'football12',
  'baseball12',
  'monkey1234',
  'dragon1234',
  'sunshine12',
  'princess12',
  'master1234',
]);

export const validatePasswordStrength = (
  password,
  { cardNo = '', rollNo = '', mobileNo = '', username = '' } = {}
) => {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long' };
  }
  if (password.length > 128) {
    return { valid: false, message: 'Password cannot exceed 128 characters' };
  }

  const lower = password.toLowerCase().trim();
  if (COMMON_PASSWORDS.has(lower)) {
    return { valid: false, message: 'Password is too common. Please choose a stronger password' };
  }

  const forbiddenMatches = [cardNo, rollNo, mobileNo, username]
    .map((v) => String(v || '').trim().toLowerCase())
    .filter(Boolean);

  if (forbiddenMatches.includes(lower)) {
    return { valid: false, message: 'Password cannot be the same as your card number, mobile number, or username' };
  }

  const digitsOnlyPass = password.replace(/\D/g, '');
  const digitsOnlyMobile = String(mobileNo || '').replace(/\D/g, '');
  if (digitsOnlyMobile && digitsOnlyPass && digitsOnlyPass === digitsOnlyMobile) {
    return { valid: false, message: 'Password cannot be your mobile number' };
  }

  return { valid: true };
};
