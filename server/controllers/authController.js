const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const error = new Error('JWT_SECRET is not configured');
    error.statusCode = 500;
    throw error;
  }
  return secret;
};

const serializeUser = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
});

const createToken = (user) => jwt.sign(
  { sub: String(user._id) },
  getJwtSecret(),
  { expiresIn: '1h' },
);

const createAuthController = (User) => {
  const register = async (req, res, next) => {
    const { name, email, password } = req.body || {};
    if (
      typeof name !== 'string' || !name.trim()
      || typeof email !== 'string' || !email.trim()
      || typeof password !== 'string' || !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required',
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long',
      });
    }

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password: passwordHash,
      });

      return res.status(201).json({
        success: true,
        message: 'User registered successfully',
        user: serializeUser(user),
        token: createToken(user),
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists',
        });
      }
      return next(error);
    }
  };

  const login = async (req, res, next) => {
    const { email, password } = req.body || {};
    if (
      typeof email !== 'string' || !email.trim()
      || typeof password !== 'string' || !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    try {
      const user = await User.findOne({ email: email.trim().toLowerCase() })
        .select('+password');
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Login successful',
        user: serializeUser(user),
        token: createToken(user),
      });
    } catch (error) {
      return next(error);
    }
  };

  const getCurrentUser = (req, res) => res.status(200).json({
    success: true,
    user: serializeUser(req.user),
  });

  return { register, login, getCurrentUser };
};

module.exports = { createAuthController, serializeUser };
