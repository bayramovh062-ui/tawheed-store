import { useEffect, useState } from 'react'
import '../css/verifyOtp.css'
import { MuiOtpInput } from 'mui-one-time-password-input'
import { Button } from '@mui/material'
import { useSelector } from 'react-redux'
import type { RootState, AppDispatch } from '../redux/store'
import { useDispatch } from 'react-redux'
import { fetchVerifyOtpResult, fetchResendOtp } from '../redux/slice/authSlice'
import { useNavigate } from 'react-router-dom'
import { Alert } from '@mui/material'

function VerifyOtpPage() {
    const loading = useSelector((state: RootState) => state.auth.loading)
    const [secondsLeft, setSecondsLeft] = useState(60)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [otp, setOtp] = useState('')
    const validateChar = (value: string): boolean => {
        return /^[0-9]$/.test(value);
    };
    const email = useSelector((state: RootState) => state.auth.email);
    const dispatch = useDispatch<AppDispatch>()
    const navigate = useNavigate()
    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setError('')
        setSuccess('')
        try {
            const verifyResult = await dispatch(fetchVerifyOtpResult({ email: email || '', otpCode: otp })).unwrap()
            if (verifyResult.token) {
                navigate('/')
            }
        } catch (err) {
            setError(typeof err === 'string' ? err : 'An error occurred while verifying OTP')
        }
    }


    const handleResend = async () => {
        if (secondsLeft > 0 || loading) return
        setError('')
        setSuccess('')
        try {
            const result = await dispatch(fetchResendOtp(email || '')).unwrap()
            setSuccess(result.message)
            setOtp('')
            setSecondsLeft(60)
        } catch (err) {
            setError(typeof err === 'string' ? err : 'An error occurred while resending OTP')
        }
    }

    useEffect(() => {
        if (secondsLeft <= 0) return
        const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
        return () => clearTimeout(timer)
    }, [secondsLeft])
    return (
        <>
            <div className="verify-otp-container">
                <div className="verify-otp-form-wrapper">
                    <h2 className="verify-otp-title">Verify email</h2>
                    <p className="verify-otp-description">Please enter the 6-digit code sent to your email.</p>
                    <form className="verify-otp-form" onSubmit={handleSubmit}>
                        <MuiOtpInput
                            value={otp}
                            onChange={setOtp}
                            length={6}
                            sx={{ width: '90%', marginBottom: '20px' }}
                            autoFocus
                            validateChar={validateChar}
                            TextFieldsProps={{
                                type: 'password',
                                slotProps: {
                                    htmlInput: {
                                        inputMode: 'numeric',
                                        pattern: '[0-9]*',
                                    },
                                },
                            }}
                        />
                        <Button type="submit" variant="contained" sx={{ width: '90%' }} disabled={loading}>
                            {loading ? 'Please wait...' : 'Verify'}
                        </Button>
                    </form >
                    <p className="verify-otp-resend">
                        Didn't receive the code?{' '}
                        {secondsLeft > 0 ? (
                            <span>Resend in {secondsLeft}s</span>
                        ) : (
                            <a href="#" className="verify-otp-resend-link" onClick={(e) => { e.preventDefault(); handleResend() }}>
                                Resend
                            </a>
                        )}
                    </p>
                    {error && <Alert severity="error" sx={{ width: '90%', marginBottom: '16px' }}>{error}</Alert>}
                    {success && <Alert severity="success" sx={{ width: '90%', marginBottom: '16px' }}>{success}</Alert>}
                </div>

            </div>
        </>
    )
}

export default VerifyOtpPage