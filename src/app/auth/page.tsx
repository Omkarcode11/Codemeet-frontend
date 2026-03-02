"use client"
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

function AuthPage() {
   const navigate = useRouter()

   useEffect(() => {
    navigate.push('/auth/login')
   }, [navigate])
  return (
    <div>Redirecting to auth page...</div>
  )
}

export default AuthPage