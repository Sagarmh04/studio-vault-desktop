import { JSX, useEffect, useState, useMemo, useCallback, useRef } from 'react'
import Dashboard from './components/Dashboard'
import logo from './assets/logo.png'

// Generate random triangles once
function generateTriangles(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    size: 200 + Math.random() * 400,
    left: Math.random() * 100,
    top: Math.random() * 100,
    rotation: Math.random() * 360,
    duration: 30 + Math.random() * 40,
    direction: Math.random() > 0.5 ? 1 : -1
  }))
}

type AppState = 'loading' | 'login' | 'offline' | 'authenticated' | 'error'

function App(): JSX.Element {
  const [appState, setAppState] = useState<AppState>('loading')
  const [user, setUser] = useState<any>(null)
  const [fadeIn, setFadeIn] = useState(false)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [isRetrying, setIsRetrying] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const loadingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const loginTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const triangles = useMemo(() => generateTriangles(5), [])

  // Validate environment variables
  const COGNITO_DOMAIN = import.meta.env.VITE_COGNITO_DOMAIN
  const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID
  const REDIRECT_URI = import.meta.env.VITE_REDIRECT_URI

  const isConfigValid = Boolean(COGNITO_DOMAIN && CLIENT_ID && REDIRECT_URI)

  const loginUrl = isConfigValid
    ? `https://${COGNITO_DOMAIN}/oauth2/authorize?identity_provider=Google&client_id=${CLIENT_ID}&response_type=code&scope=email+openid+profile&redirect_uri=${REDIRECT_URI}`
    : ''

  const handleRetry = useCallback(() => {
    setIsRetrying(true)
    setAppState('loading')
    // @ts-ignore
    window.api.retryAuth()

    // Timeout for retry as well
    loadingTimeoutRef.current = setTimeout(() => {
      if (appState === 'loading') {
        setIsRetrying(false)
        setAppState('offline')
      }
    }, 15000)
  }, [appState])

  // Auto-retry when network comes back online
  useEffect(() => {
    const handleOnline = () => {
      if (appState === 'offline') {
        console.log('Network back online, retrying...')
        handleRetry()
      }
    }

    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [appState, handleRetry])

  // Check config validity on mount
  useEffect(() => {
    if (!isConfigValid) {
      console.error('Missing environment variables for authentication')
      setErrorMessage('Configuration error. Please contact support.')
      setAppState('error')
      return
    }
  }, [isConfigValid])

  useEffect(() => {
    setTimeout(() => setFadeIn(true), 50)

    // Loading timeout - fallback to login after 10 seconds
    loadingTimeoutRef.current = setTimeout(() => {
      if (appState === 'loading') {
        console.warn('Loading timeout - showing login screen')
        setAppState('login')
      }
    }, 10000)

    // @ts-ignore
    window.api.onAuthSuccess((data) => {
      console.log("Renderer: Auth Success")
      if (loadingTimeoutRef.current) clearTimeout(loadingTimeoutRef.current)
      if (loginTimeoutRef.current) clearTimeout(loginTimeoutRef.current)
      setUser(data)
      setAppState('authenticated')
      setIsRetrying(false)
      setIsLoggingIn(false)
    })

    // @ts-ignore
    window.api.onAuthError((err) => {
      console.warn("Renderer: Auth error:", err)
      if (loadingTimeoutRef.current) clearTimeout(loadingTimeoutRef.current)
      setIsRetrying(false)

      if (err === 'no-internet') {
        setAppState('offline')
      } else {
        setUser(null)
        setAppState('login')
      }
    })

    return () => {
      // @ts-ignore
      window.api.removeListeners()
      if (loadingTimeoutRef.current) clearTimeout(loadingTimeoutRef.current)
      if (loginTimeoutRef.current) clearTimeout(loginTimeoutRef.current)
    }
  }, [])

  const handleLogin = useCallback(() => {
    if (isLoggingIn || !loginUrl) return

    setIsLoggingIn(true)

    // Try to open in browser
    const popup = window.open(loginUrl, '_blank')

    // Check if popup was blocked
    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      console.warn('Popup may have been blocked')
      // Still proceed - the URL might open in default browser via Electron
    }

    // Reset after 8 seconds (give user time to complete OAuth flow)
    loginTimeoutRef.current = setTimeout(() => {
      setIsLoggingIn(false)
    }, 8000)
  }, [isLoggingIn, loginUrl])

  const handleLogout = useCallback(() => {
    // @ts-ignore
    window.api.logout()
    setUser(null)
    setAppState('login')
  }, [])

  const styles = {
    container: {
      height: '100vh',
      width: '100vw',
      display: 'flex',
      flexDirection: 'column' as const,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#0a0a0a',
      color: '#ffffff',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      transition: 'opacity 0.3s ease',
      opacity: fadeIn ? 1 : 0,
      position: 'relative' as const,
      overflow: 'hidden'
    },
    triangleContainer: {
      position: 'absolute' as const,
      inset: 0,
      pointerEvents: 'none' as const,
      overflow: 'hidden'
    },
    logo: {
      width: '90px',
      height: '90px',
      objectFit: 'contain' as const,
      marginBottom: '20px',
      filter: 'drop-shadow(0 2px 10px rgba(102, 126, 234, 0.15))'
    },
    appTitle: {
      fontSize: '26px',
      fontWeight: '600',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      marginBottom: '6px',
      letterSpacing: '-0.5px'
    },
    card: {
      backgroundColor: 'rgba(18, 18, 18, 0.95)',
      backdropFilter: 'blur(20px)',
      padding: '44px 48px',
      borderRadius: '16px',
      textAlign: 'center' as const,
      width: '380px',
      boxShadow: '0 25px 80px rgba(0,0,0,0.6)',
      border: '1px solid rgba(255,255,255,0.04)',
      position: 'relative' as const,
      zIndex: 1
    },
    button: {
      backgroundColor: 'transparent',
      color: '#e0e0e0',
      border: '1px solid rgba(255,255,255,0.12)',
      padding: '14px 24px',
      borderRadius: '8px',
      fontSize: '14px',
      fontWeight: '500',
      cursor: 'pointer',
      width: '100%',
      marginTop: '28px',
      transition: 'all 0.2s ease',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '10px',
      letterSpacing: '0.3px'
    },
    buttonDisabled: {
      opacity: 0.5,
      cursor: 'not-allowed'
    },
    subtitle: {
      color: '#666',
      fontSize: '14px',
      marginBottom: '4px',
      fontWeight: '400'
    },
    spinner: {
      width: '28px',
      height: '28px',
      border: '2px solid rgba(102, 126, 234, 0.15)',
      borderTop: '2px solid #667eea',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    },
    smallSpinner: {
      width: '16px',
      height: '16px',
      border: '2px solid rgba(255,255,255,0.1)',
      borderTop: '2px solid #fff',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    },
    loadingText: {
      color: '#555',
      fontSize: '13px',
      marginTop: '16px'
    },
    offlineText: {
      color: '#ff6b6b',
      fontSize: '15px',
      fontWeight: '500',
      marginBottom: '4px'
    },
    errorText: {
      color: '#ff8a65',
      fontSize: '14px',
      fontWeight: '400',
      marginTop: '8px'
    },
    retryButton: {
      backgroundColor: 'transparent',
      color: '#888',
      border: '1px solid rgba(255,255,255,0.1)',
      padding: '12px 24px',
      borderRadius: '8px',
      fontSize: '13px',
      fontWeight: '500',
      cursor: 'pointer',
      marginTop: '24px',
      transition: 'all 0.2s ease',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px'
    }
  }

  const keyframes = `
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    
    @keyframes floatRotate {
      0% { transform: rotate(var(--start-rotation)); }
      100% { transform: rotate(calc(var(--start-rotation) + var(--rotate-amount))); }
    }
  `

  const FloatingTriangles = () => (
    <div style={styles.triangleContainer}>
      {triangles.map((t) => (
        <svg
          key={t.id}
          style={{
            position: 'absolute',
            left: `${t.left}%`,
            top: `${t.top}%`,
            width: `${t.size}px`,
            height: `${t.size}px`,
            transform: `translate(-50%, -50%) rotate(${t.rotation}deg)`,
            animation: `floatRotate ${t.duration}s linear infinite`,
            ['--start-rotation' as any]: `${t.rotation}deg`,
            ['--rotate-amount' as any]: `${t.direction * 360}deg`
          }}
          viewBox="0 0 100 100"
        >
          <polygon
            points="50,10 90,90 10,90"
            fill="none"
            stroke="rgba(255,255,255,0.04)"
            strokeWidth="1"
          />
        </svg>
      ))}
    </div>
  )

  // ERROR STATE (config issues)
  if (appState === 'error') {
    return (
      <>
        <style>{keyframes}</style>
        <div style={styles.container}>
          <FloatingTriangles />
          <div style={styles.card}>
            <img src={logo} alt="StudioVault Logo" style={{ ...styles.logo, opacity: 0.6 }} />
            <h2 style={styles.appTitle}>StudioVault</h2>
            <p style={styles.errorText}>{errorMessage}</p>
          </div>
        </div>
      </>
    )
  }

  // LOADING STATE
  if (appState === 'loading') {
    return (
      <>
        <style>{keyframes}</style>
        <div style={styles.container}>
          <FloatingTriangles />
          <div style={{ ...styles.card, padding: '50px' }}>
            <img src={logo} alt="StudioVault Logo" style={styles.logo} />
            <h2 style={styles.appTitle}>StudioVault</h2>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '24px' }}>
              <div style={styles.spinner}></div>
            </div>
            <p style={styles.loadingText}>
              {isRetrying ? 'Reconnecting...' : 'Checking session...'}
            </p>
          </div>
        </div>
      </>
    )
  }

  // OFFLINE STATE
  if (appState === 'offline') {
    return (
      <>
        <style>{keyframes}</style>
        <div style={styles.container}>
          <FloatingTriangles />
          <div style={styles.card}>
            <img src={logo} alt="StudioVault Logo" style={{ ...styles.logo, opacity: 0.6 }} />
            <h2 style={styles.appTitle}>StudioVault</h2>
            <div style={{ marginTop: '24px' }}>
              <p style={styles.offlineText}>No internet connection</p>
              <p style={{ ...styles.subtitle, marginTop: '8px' }}>Check your network and try again</p>
            </div>
            <button
              style={{
                ...styles.retryButton,
                ...(isRetrying ? { opacity: 0.6, cursor: 'not-allowed' } : {})
              }}
              onClick={handleRetry}
              disabled={isRetrying}
              onMouseEnter={(e) => {
                if (!isRetrying) {
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)'
                  e.currentTarget.style.color = '#ccc'
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'
                e.currentTarget.style.color = '#888'
              }}
            >
              {isRetrying ? (
                <>
                  <div style={styles.smallSpinner}></div>
                  Retrying...
                </>
              ) : (
                <>
                  <span>↻</span>
                  Retry
                </>
              )}
            </button>
          </div>
        </div>
      </>
    )
  }

  // DASHBOARD (Authenticated)
  if (appState === 'authenticated' && user) {
    return <Dashboard user={user} onLogout={handleLogout} />
  }

  // LOGIN SCREEN
  return (
    <>
      <style>{keyframes}</style>
      <div style={styles.container}>
        <FloatingTriangles />
        <div style={styles.card}>
          <img src={logo} alt="StudioVault Logo" style={styles.logo} />
          <h1 style={styles.appTitle}>StudioVault</h1>
          <p style={styles.subtitle}>Secure your creative assets</p>
          <button
            onClick={handleLogin}
            disabled={isLoggingIn}
            style={{
              ...styles.button,
              ...(isLoggingIn ? styles.buttonDisabled : {})
            }}
            onMouseEnter={(e) => {
              if (!isLoggingIn) {
                e.currentTarget.style.borderColor = 'rgba(102, 126, 234, 0.5)'
                e.currentTarget.style.backgroundColor = 'rgba(102, 126, 234, 0.08)'
                e.currentTarget.style.color = '#fff'
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'
              e.currentTarget.style.backgroundColor = 'transparent'
              e.currentTarget.style.color = '#e0e0e0'
            }}
          >
            {isLoggingIn ? (
              <>
                <div style={styles.smallSpinner}></div>
                Opening browser...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" fill="#4285F4" />
                  <path d="M9.003 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.96v2.332C2.44 15.983 5.485 18 9.003 18z" fill="#34A853" />
                  <path d="M3.964 10.712c-.18-.54-.282-1.117-.282-1.71 0-.593.102-1.17.282-1.71V4.96H.957C.347 6.175 0 7.55 0 9.002c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05" />
                  <path d="M9.003 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.464.891 11.428 0 9.002 0 5.485 0 2.44 2.017.96 4.958L3.967 7.29c.708-2.127 2.692-3.71 5.036-3.71z" fill="#EA4335" />
                </svg>
                Continue with Google
              </>
            )}
          </button>
        </div>
      </div>
    </>
  )
}

export default App