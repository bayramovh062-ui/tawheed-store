import { Avatar } from '@mui/material'
import '../css/header.css'
import logoImg from '../images/logo.png'
import textImg from '../images/text.png'
import SearchIcon from '@mui/icons-material/Search'
import PersonIcon from '@mui/icons-material/Person'
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart'
import FavoriteIcon from '@mui/icons-material/Favorite'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import { useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import type { RootState } from '../redux/store'
import { CircularProgress } from '@mui/material'
import { useState } from 'react'
import { logout } from '../redux/slice/authSlice'
import { useDispatch } from 'react-redux'
import type { AppDispatch } from '../redux/store'
import { Menu } from '@mui/material'
import MenuItem from '@mui/material/MenuItem';
function Header() {
    const { user, authChecked, token } = useSelector((state: RootState) => state.auth)
    const navigate = useNavigate()
    const dispatch = useDispatch<AppDispatch>()
    const [search, setSearch] = useState('')
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)



    const handleLogOut = () => {
        setAnchorEl(null)
        dispatch(logout())
        navigate('/')
    }

    return (
        <header className="header-wrapper">

            <div className="header-container">
                <div className="left-navbar" onClick={() => {
                    navigate('/')
                }}>
                    <img className="logo-img" src={logoImg} alt="Logo" />
                    <img className="text-img" src={textImg} alt="Brand Name" />
                </div>

                <div className="middle-navbar">
                    <SearchIcon className="search-icon" />
                    <input className="search-input" type="text" placeholder="Search a product" value={search} onChange={(e) => {
                        setSearch(e.target.value)
                    }} />
                </div>

                <div className="right-navbar">
                    <div className="main-header-icons">
                        <FavoriteIcon className="header-icon" />
                        <ShoppingCartIcon className="header-icon" />
                        <DarkModeIcon className="header-icon" />
                    </div>

                    {authChecked ? (!token ? (
                        <div className="login-button-wrapper">
                            <PersonIcon className="person-icon" />
                            <button className="login-register-button" onClick={() => navigate('/register')}>
                                Login/Register
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className='flex-row' style={{ cursor: 'pointer' }} onClick={(e) => {
                                setAnchorEl(e.currentTarget)
                            }}>
                                <Avatar style={{ marginRight: '10px', marginTop: '11px' }} className="avatar" alt="your profile" sx={{ bgcolor: 'deepskyblue', width: 38, height: 38 }}>
                                    {user ? user.name[0] : <PersonIcon></PersonIcon>}
                                </Avatar>
                                <p style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontWeight: 'bold', marginTop: '23px' }}>My account</p>
                            </div>
                            <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => {
                                setAnchorEl(null)
                            }}>
                                <MenuItem onClick={handleLogOut}>Logout</MenuItem>
                            </Menu>
                        </>
                    )) : (
                        <CircularProgress size={24} />
                    )}
                </div>
            </div>
        </header>
    )
}

export default Header