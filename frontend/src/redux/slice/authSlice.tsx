// enum roles {
//     USER,
//     ADMIN
// }

import { createAsyncThunk, createSlice } from "@reduxjs/toolkit"
import api from '../../api/axiosClient'

export interface user {
    id: number,
    email: string,
    name: string,
    last_name: string,
    role: 'USER' | 'ADMIN',
    location: string
}

export interface loginCredentials {
    email: string,
    password: string
}

export interface loginAuthStateType {
    token: null | string,
    user: user | null,
    loading: boolean,
    error: string | null,
    email: string | null,
    authChecked: boolean
}

export const authState: loginAuthStateType = {
    token: localStorage.getItem('token') || null,
    user: null,
    error: null,
    email: sessionStorage.getItem('otpEmail'),
    loading: false,
    authChecked: !localStorage.getItem('token')
}

export interface registerDataCredentials {
    firstName: string,
    lastName: string,
    email: string,
    password: string,
    location?: string
}


export const fetchLoginResult = createAsyncThunk('post/login', async (credentials: loginCredentials, { rejectWithValue }) => {
    try {
        const response = await api.post('/auth/login', credentials)

        if (response.data.token) {
            localStorage.setItem('token', response.data.token)
        }

        return response.data
    } catch (error: any) {
        return rejectWithValue(
            error.response?.data?.message || 'An error occuried while login'
        )
    }
})

export const fetchGetMeResult = createAsyncThunk('get/me', async (nothing: string, { rejectWithValue }) => {
    try {
        const response = await api.get('/auth/me')
        return response.data
    } catch (error: any) {
        return rejectWithValue(
            error.response?.data?.message || 'An error occuried while getting data'
        )
    }
})

export const fetchRegisterResult = createAsyncThunk('post/register', async (registerData: registerDataCredentials, { rejectWithValue, }) => {
    try {

        const registerDetails = {
            name: registerData.firstName,
            last_name: registerData.lastName,
            email: registerData.email,
            password: registerData.password
        }
        const response = await api.post('/auth/register', registerDetails)
        sessionStorage.setItem('otpEmail', response.data.email)
        return response.data

    } catch (error: any) {
        return rejectWithValue(error.response?.data?.message || 'An error occuried while login')
    }
})

export interface verifyOtpCredentials {
    email: string;
    otpCode: string;
}

export const fetchVerifyOtpResult = createAsyncThunk('post/verify-otp', async (verifyOtpData: verifyOtpCredentials, { rejectWithValue }) => {
    try {
        const response = await api.post(`/auth/verify-otp`, verifyOtpData)
        if (response.data.token) {
            localStorage.setItem('token', response.data.token)
        }
        sessionStorage.removeItem('otpEmail')
        return response.data
    } catch (error: any) {
        return rejectWithValue(error.response?.data?.message || 'An error occuried while verifying OTP')
    }
})

export const fetchResendOtp = createAsyncThunk('post/resend-otp', async (email: string, { rejectWithValue }) => {
    try {
        const response = await api.post(`/auth/resend-otp`, { email })
        return response.data
    } catch (error: any) {
        return rejectWithValue(error.response?.data?.message || 'An error occurred while resending OTP')
    }
})

const authSlice = createSlice({
    name: "auth",
    initialState: authState,
    reducers: {
        logout: (state) => {
            state.token = null
            state.user = null
            state.email = null
            state.error = null
            localStorage.removeItem('token')
        }
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchLoginResult.pending, (state) => {
                state.loading = true
                state.error = null
            })
            .addCase(fetchLoginResult.fulfilled, (state, action) => {
                state.loading = false
                state.token = action.payload.token
                state.user = action.payload.data
                state.email = action.payload.data.email
            })
            .addCase(fetchLoginResult.rejected, (state, action) => {
                state.loading = false
                state.error = action.payload as string
            })
            .addCase(fetchRegisterResult.pending, (state) => {
                state.loading = true
                state.error = null
            })
            .addCase(fetchRegisterResult.fulfilled, (state, action) => {
                state.loading = false
                state.email = action.payload.email
            })
            .addCase(fetchRegisterResult.rejected, (state, action) => {
                state.loading = false
                state.error = action.payload as string
            })
            .addCase(fetchVerifyOtpResult.pending, (state) => {
                state.loading = true
                state.error = null
            })
            .addCase(fetchVerifyOtpResult.fulfilled, (state, action) => {
                state.loading = false
                state.token = action.payload.token
                state.user = action.payload.data
                state.email = null
            })
            .addCase(fetchVerifyOtpResult.rejected, (state, action) => {
                state.loading = false
                state.error = action.payload as string
            })
            .addCase(fetchResendOtp.pending, (state) => {
                state.loading = true
                state.error = null
            })
            .addCase(fetchResendOtp.fulfilled, (state) => {
                state.loading = false
            })
            .addCase(fetchResendOtp.rejected, (state, action) => {
                state.loading = false
                state.error = action.payload as string
            })
            .addCase(fetchGetMeResult.fulfilled, (state, action) => {
                state.loading = false
                state.user = action.payload.data
                state.authChecked = true
            })
            .addCase(fetchGetMeResult.pending, (state) => {
                state.loading = true
            })
            .addCase(fetchGetMeResult.rejected, (state, action) => {
                state.loading = false
                state.error = action.payload as string
                state.authChecked = true
            })

    }
})



export const { logout } = authSlice.actions;
export default authSlice.reducer;