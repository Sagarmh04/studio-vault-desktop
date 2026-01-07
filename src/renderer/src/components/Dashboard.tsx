import { JSX, useState } from 'react'
import logo from '../assets/logo.png'

interface DashboardProps {
    user: any
    onLogout: () => void
}

export default function Dashboard({ user, onLogout }: DashboardProps): JSX.Element {
    const [activeTab, setActiveTab] = useState('gallery')

    const styles = {
        layout: {
            display: 'flex',
            height: '100vh',
            width: '100vw',
            backgroundColor: '#0f0f0f',
            color: '#fff',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
            overflow: 'hidden'
        },
        sidebar: {
            width: '260px',
            backgroundColor: '#161616',
            display: 'flex',
            flexDirection: 'column' as const,
            borderRight: '1px solid rgba(255,255,255,0.05)',
            padding: '24px 16px'
        },
        logoArea: {
            fontSize: '22px',
            fontWeight: '600',
            marginBottom: '40px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            paddingLeft: '8px'
        },
        logoImg: {
            width: '36px',
            height: '36px',
            objectFit: 'contain' as const
        },
        logoText: {
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontWeight: '600'
        },
        menuItem: (isActive: boolean) => ({
            padding: '12px 16px',
            borderRadius: '10px',
            cursor: 'pointer',
            marginBottom: '4px',
            backgroundColor: isActive ? 'rgba(102, 126, 234, 0.15)' : 'transparent',
            color: isActive ? '#fff' : '#888',
            transition: 'all 0.2s ease',
            fontSize: '14px',
            fontWeight: isActive ? '500' : '400',
            borderLeft: isActive ? '3px solid #667eea' : '3px solid transparent'
        }),
        content: {
            flex: 1,
            padding: '40px 48px',
            overflowY: 'auto' as const,
            backgroundColor: '#0f0f0f'
        },
        header: {
            fontSize: '28px',
            fontWeight: '600',
            marginBottom: '24px',
            color: '#fff'
        },
        userProfile: {
            marginTop: 'auto',
            paddingTop: '20px',
            borderTop: '1px solid rgba(255,255,255,0.05)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '16px 8px 8px'
        },
        avatar: {
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '16px',
            fontWeight: '500',
            color: '#fff',
            flexShrink: 0
        },
        userInfo: {
            display: 'flex',
            flexDirection: 'column' as const,
            gap: '2px',
            overflow: 'hidden'
        },
        userName: {
            fontSize: '14px',
            fontWeight: '500',
            color: '#fff',
            whiteSpace: 'nowrap' as const,
            overflow: 'hidden',
            textOverflow: 'ellipsis'
        },
        logoutBtn: {
            background: 'none',
            border: 'none',
            color: '#ff6b6b',
            cursor: 'pointer',
            fontSize: '12px',
            textAlign: 'left' as const,
            padding: 0,
            fontWeight: '400',
            transition: 'color 0.2s ease'
        },
        emptyState: {
            border: '2px dashed rgba(255,255,255,0.1)',
            borderRadius: '16px',
            height: '400px',
            display: 'flex',
            flexDirection: 'column' as const,
            alignItems: 'center',
            justifyContent: 'center',
            color: '#555',
            gap: '16px'
        },
        emptyIcon: {
            fontSize: '48px',
            opacity: 0.5
        },
        emptyText: {
            fontSize: '15px',
            color: '#666'
        }
    }

    const menuItems = [
        { id: 'gallery', label: 'All Photos', icon: '📸' },
        { id: 'clients', label: 'Clients', icon: '👥' },
        { id: 'exports', label: 'Exports', icon: '📤' },
        { id: 'settings', label: 'Settings', icon: '⚙️' },
    ]

    const getEmptyStateContent = () => {
        switch (activeTab) {
            case 'gallery':
                return { icon: '📸', text: 'No photos imported yet. Drag folders here to get started.' }
            case 'clients':
                return { icon: '👥', text: 'No clients added yet. Create your first client.' }
            case 'exports':
                return { icon: '📤', text: 'No exports yet. Export photos from the gallery.' }
            case 'settings':
                return { icon: '⚙️', text: 'Settings will appear here.' }
            default:
                return { icon: '📁', text: 'Content coming soon.' }
        }
    }

    const emptyContent = getEmptyStateContent()

    return (
        <div style={styles.layout}>
            {/* SIDEBAR */}
            <div style={styles.sidebar}>
                <div style={styles.logoArea}>
                    <img src={logo} alt="StudioVault" style={styles.logoImg} />
                    <span style={styles.logoText}>StudioVault</span>
                </div>

                <nav>
                    {menuItems.map((item) => (
                        <div
                            key={item.id}
                            style={styles.menuItem(activeTab === item.id)}
                            onClick={() => setActiveTab(item.id)}
                            onMouseEnter={(e) => {
                                if (activeTab !== item.id) {
                                    e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'
                                    e.currentTarget.style.color = '#ccc'
                                }
                            }}
                            onMouseLeave={(e) => {
                                if (activeTab !== item.id) {
                                    e.currentTarget.style.backgroundColor = 'transparent'
                                    e.currentTarget.style.color = '#888'
                                }
                            }}
                        >
                            <span style={{ marginRight: '10px' }}>{item.icon}</span>
                            {item.label}
                        </div>
                    ))}
                </nav>

                <div style={styles.userProfile}>
                    <div style={styles.avatar}>
                        {user.id_token_payload?.given_name?.[0] || user.id_token_payload?.email?.[0]?.toUpperCase() || 'U'}
                    </div>
                    <div style={styles.userInfo}>
                        <span style={styles.userName}>
                            {user.id_token_payload?.given_name || user.id_token_payload?.email?.split('@')[0] || 'User'}
                        </span>
                        <button
                            style={styles.logoutBtn}
                            onClick={onLogout}
                            onMouseEnter={(e) => e.currentTarget.style.color = '#ff4444'}
                            onMouseLeave={(e) => e.currentTarget.style.color = '#ff6b6b'}
                        >
                            Sign Out
                        </button>
                    </div>
                </div>
            </div>

            {/* MAIN CONTENT AREA */}
            <div style={styles.content}>
                <h1 style={styles.header}>
                    {menuItems.find(i => i.id === activeTab)?.icon} {menuItems.find(i => i.id === activeTab)?.label}
                </h1>

                <div style={styles.emptyState}>
                    <span style={styles.emptyIcon}>{emptyContent.icon}</span>
                    <p style={styles.emptyText}>{emptyContent.text}</p>
                </div>
            </div>
        </div>
    )
}
