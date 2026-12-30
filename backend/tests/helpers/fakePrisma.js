let users = []
let nextId = 1

const clone = (u) => (u ? { ...u } : null)

const user = {
    findUnique: async ({ where }) =>
        clone(users.find((u) => (where.id !== undefined ? u.id === where.id : u.email === where.email))),

    create: async ({ data }) => {
        const newUser = {
            id: nextId++,
            isVerified: false,
            otpCode: null,
            otpExpiresAt: null,
            otpAttemptsCount: 0,
            loginAttemptCount: 0,
            lockUntil: null,
            role: 'USER',
            location: null,
            ...data,
        }
        users.push(newUser)
        return clone(newUser)
    },

    update: async ({ where, data }) => {
        const existing = users.find((u) => u.email === where.email)
        if (!existing) throw new Error('Record not found')
        for (const [key, value] of Object.entries(data)) {
            if (value && typeof value === 'object' && 'increment' in value) {
                existing[key] += value.increment
            } else {
                existing[key] = value
            }
        }
        return clone(existing)
    },
}

const reset = () => {
    users = []
    nextId = 1
}

const getUsers = () => users

module.exports = { user, reset, getUsers }