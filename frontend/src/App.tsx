import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { Navbar } from './components/Navbar'
import { ProtectedRoute } from './components/ProtectedRoute'
import { RoleRoute } from './components/RoleRoute'
import { LoginPage } from './pages/LoginPage'
import { ModuleCategoriesPage } from './pages/ModuleCategoriesPage'
import { ModulesPage } from './pages/ModulesPage'
import { PersonsPage } from './pages/PersonsPage'
import { PublicPage } from './pages/PublicPage'
import { RoleModulesPage } from './pages/RoleModulesPage'
import { RolesPage } from './pages/RolesPage'
import { TestPage } from './pages/TestPage'
import { UserRolesPage } from './pages/UserRolesPage'
import { UsersPage } from './pages/UsersPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Navbar />
        <Routes>
          <Route path="/" element={<PublicPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/test"
            element={
              <ProtectedRoute>
                <TestPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/users"
            element={
              <RoleRoute role="ADMINISTRATOR">
                <UsersPage />
              </RoleRoute>
            }
          />
          <Route
            path="/roles"
            element={
              <RoleRoute role="ADMINISTRATOR">
                <RolesPage />
              </RoleRoute>
            }
          />
          <Route
            path="/module-categories"
            element={
              <RoleRoute role="ADMINISTRATOR">
                <ModuleCategoriesPage />
              </RoleRoute>
            }
          />
          <Route
            path="/modules"
            element={
              <RoleRoute role="ADMINISTRATOR">
                <ModulesPage />
              </RoleRoute>
            }
          />
          <Route
            path="/persons"
            element={
              <RoleRoute role="ADMINISTRATOR">
                <PersonsPage />
              </RoleRoute>
            }
          />
          <Route
            path="/user-roles"
            element={
              <RoleRoute role="ADMINISTRATOR">
                <UserRolesPage />
              </RoleRoute>
            }
          />
          <Route
            path="/role-modules"
            element={
              <RoleRoute role="ADMINISTRATOR">
                <RoleModulesPage />
              </RoleRoute>
            }
          />
          <Route path="*" element={<PublicPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
