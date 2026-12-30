const prisma = require('../config/prisma')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const env = require('../config/env')
const { asyncHandler } = require('../utils/asyncHandler')
const secretKey = env.JWT_SECRET
const { AppError } = require('../utils/AppError')
const { sendOtpEmail } = require('../utils/sendEmail');
const crypto = require('crypto')

const saltRounds = 10
const dummyHash = bcrypt.hashSync('dummy-password', saltRounds)


const createHash = async (password, saltCount) => {
    return await bcrypt.hash(password, saltCount)

}

const compareHash = async (password, hash) => {
    return await bcrypt.compare(password, hash)
}

const findUserByEmail = async (newEmail) => {
    return await prisma.user.findUnique({
        where: { email: newEmail }
    })
}

const createPayload = (id, email, role) => {
    return {
        id,
        email,
        role
    }
}

const register = asyncHandler(async (req, res) => {
    const { password, name, last_name, location } = req.body
    const email = req.body.email.toLowerCase().trim()
    const haveUser = await findUserByEmail(email)
    if (haveUser) {
        if (haveUser.isVerified) {
            throw new AppError('This email already used for register', 400)
        }
    }
    const hashedPassword = await createHash(password, saltRounds)
    const otpCode = generateOtp()
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    const otpHash = await createHash(otpCode, saltRounds);
    if (haveUser) {

        await prisma.user.update({
            where: { email },
            data: {
                otpCode: otpHash,
                otpExpiresAt,
                otpAttemptsCount: 0
            }
        })
    } else {
        await prisma.user.create({
            data: {
                'name': name,
                'last_name': last_name,
                'password': hashedPassword,
                'email': email,
                'location': location,
                'role': 'USER',
                otpCode: otpHash,
                otpExpiresAt,
                otpAttemptsCount: 0
            }
        })
    }


    await sendOtpEmail(email, otpCode)
    return res.status(201).json({
        message: 'Registration successful. Please verify the OTP code sent to your email.',
        email: email
    })
})

const login = asyncHandler(async (req, res) => {
    const { password } = req.body
    const email = req.body.email.toLowerCase().trim()

    let user = await findUserByEmail(email)
    if (!user) {
        await compareHash(password, dummyHash) // Dummy hash comparison to mitigate timing attacks
        throw new AppError('Invalid email or password', 400)
    }

    if (user.lockUntil) {
        if (new Date() < user.lockUntil) {
            throw new AppError('Account is temporarily locked due to multiple failed login attempts. Please try again later.', 403);
        } else {
            user = await prisma.user.update({
                where: { email },
                data: { lockUntil: null, loginAttemptCount: 0 }
            });
        }

    }

    if (!await compareHash(password, user.password)) {
        const updated = await prisma.user.update({
            where: { email },
            data: { loginAttemptCount: { increment: 1 } }
        })
        if (updated.loginAttemptCount >= 5) {   // bu, 5-ci səhv idisə
            await prisma.user.update({
                where: { email },
                data: { lockUntil: new Date(Date.now() + 15 * 60 * 1000) }
            })
        }
        throw new AppError('Invalid email or password', 400)
    }
    if (!user.isVerified) {
        throw new AppError('Please verify your email address before logging in', 403);
    }
    const payload = createPayload(user.id, user.email, user.role)
    const options = {
        expiresIn: '10d',
    }
    const token = jwt.sign(payload, secretKey, options)

    await prisma.user.update({
        where: { email },
        data: { loginAttemptCount: 0, lockUntil: null }
    });
    return res.status(200).json({
        "message": "Login succesfull",
        "token": token,
        "data": {
            id: user.id,
            email: user.email,
            name: user.name,
            last_name: user.last_name,
            role: user.role,
            location: user.location,
        }
    })
})

const verifyOtp = asyncHandler(async (req, res) => {
    const { otpCode } = req.body;
    const email = req.body.email.toLowerCase().trim()

    let user = await findUserByEmail(email);

    if (!user) {
        throw new AppError('User not found', 404);
    }

    if (user.isVerified) {
        throw new AppError('User is already verified', 400);
    }

    user = await prisma.user.update({
        where: { email },
        data: { otpAttemptsCount: { increment: 1 } }
    });

    if (new Date() > user.otpExpiresAt) {
        await prisma.user.update({
            where: { email },
            data: { otpCode: null, otpExpiresAt: null }
        });
        throw new AppError('OTP code has expired', 400);
    }

    if (user.otpAttemptsCount > 5) {
        await prisma.user.update({
            where: { email },
            data: { otpCode: null, otpExpiresAt: null }
        });
        throw new AppError('Maximum OTP attempts exceeded. Please request a new OTP.', 400);
    }

    if (!user.otpCode) {
        throw new AppError('OTP code not found. Please request a new OTP.', 400);
    }

    if (!await compareHash(otpCode, user.otpCode)) {
        throw new AppError('Invalid OTP code', 400);
    }





    const updatedUser = await prisma.user.update({
        where: { email },
        data: { isVerified: true, otpCode: null, otpExpiresAt: null }
    });

    const payload = createPayload(updatedUser.id, updatedUser.email, updatedUser.role);
    const options = {
        expiresIn: '10d',
    };
    const token = jwt.sign(payload, secretKey, options);

    return res.status(200).json({
        message: 'Email verified successfully',
        token: token,
        data: {
            id: updatedUser.id,
            email: updatedUser.email,
            name: updatedUser.name,
            last_name: updatedUser.last_name,
            role: updatedUser.role,
            location: updatedUser.location
        }
    });
})

const resendOtp = asyncHandler(async (req, res) => {
    const email = req.body.email.toLowerCase().trim();
    const user = await findUserByEmail(email);
    if (!user) {
        throw new AppError('User not found', 404);
    }

    if (user.isVerified) {
        throw new AppError('User is already verified', 400);
    }

    const otpCode = generateOtp()
    const otpHash = await createHash(otpCode, saltRounds);
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await prisma.user.update({
        where: { email },
        data: { otpCode: otpHash, otpExpiresAt, otpAttemptsCount: 0 }
    });

    await sendOtpEmail(email, otpCode);

    return res.status(200).json({
        message: 'OTP code resent successfully. Please check your email.'
    });
})

const me = asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } })
    if (!user || !user.isVerified) {
        throw new AppError('User not found', 401)
    }
    return res.status(200).json({
        message: "user data found succesfully",
        "data": {
            id: user.id,
            email: user.email,
            name: user.name,
            last_name: user.last_name,
            role: user.role,
            location: user.location,
        }
    })
})

const generateOtp = () => {
    return crypto.randomInt(0, 1000000).toString().padStart(6, '0');
}

module.exports = { register, login, verifyOtp, resendOtp, generateOtp, me }