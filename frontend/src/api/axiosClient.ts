import axios from 'axios'

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json',
    },
});

const allowList = ['/auth/login', '/', '/auth/register']

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token')
        if (token) {
            config.headers.Authorization = `Bearer ${token}`
        }
        return config
    },
    (error) => Promise.reject(error)
);

api.interceptors.response.use(
    (response) => (response),
    (error) => {
        if (error.response?.status === 401 && !allowList.includes(error.config?.url)) {
            localStorage.removeItem('token')
            window.location.href = '/auth/login'
        }
        return Promise.reject(error)
    }
)

export default api