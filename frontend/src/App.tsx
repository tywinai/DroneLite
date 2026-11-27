import { useEffect } from 'react';
import { Routes, Route, HashRouter } from 'react-router-dom';

// 页面组件
import HomePage from '@/pages/HomePage';
import LoginPage from '@/pages/LoginPage';
import MainLayout from '@/components/Layout/MainLayout';

// 功能模块页面
import StructurePage from '@/pages/StructurePage';
import CircuitPage from '@/pages/CircuitPage';
import AssemblyPage from '@/pages/AssemblyPage';
import FaultPage from '@/pages/FaultPage';
import FlightPage from '@/pages/FlightPage';
import LearningPage from '@/pages/LearningPage';
import ChangePasswordPage from '@/pages/ChangePasswordPage';
import TeacherDashboardPage from '@/pages/teacher/TeacherDashboardPage';
import TeacherClassesPage from '@/pages/teacher/TeacherClassesPage';
import TeacherClassDetailPage from '@/pages/teacher/TeacherClassDetailPage';
import TeacherAssignmentsPage from '@/pages/teacher/TeacherAssignmentsPage';
import TeacherAssignmentDetailPage from '@/pages/teacher/TeacherAssignmentDetailPage';
import TeacherStudentDetailPage from '@/pages/teacher/TeacherStudentDetailPage';
import StudentAssignmentPage from '@/pages/StudentAssignmentPage';
import ScenariosPage from '@/pages/ScenariosPage';
import CropProtectionPage from '@/pages/CropProtectionPage';
import SurveyingPage from '@/pages/SurveyingPage';
import DroneFootballPage from '@/pages/DroneFootballPage';
import { ProtectedRoute, StudentRoleRoute, TeacherRoleRoute } from '@/components/ui/ProtectedRoute';
import { setUnauthorizedHandler } from '@/services/api';
import { useStore } from '@/store';

function App() {
  const initializeSession = useStore((state) => state.initializeSession);

  useEffect(() => {
    setUnauthorizedHandler(() => useStore.getState().logout());
    void initializeSession();

    return () => setUnauthorizedHandler(undefined);
  }, [initializeSession]);

  return (
    <HashRouter>
      <Routes>
        {/* 公开路由 */}
        <Route path="/login" element={<LoginPage />} />

        {/* 工作台壳层：首页公开，训练与记录页面需要登录 */}
        <Route element={<MainLayout />}>
          <Route index element={<HomePage />} />
          <Route path="/structure" element={<StudentRoleRoute><StructurePage /></StudentRoleRoute>} />
          <Route path="/components" element={<StudentRoleRoute><StructurePage /></StudentRoleRoute>} />
          <Route path="/circuit" element={<StudentRoleRoute><CircuitPage /></StudentRoleRoute>} />
          <Route path="/assembly" element={<StudentRoleRoute><AssemblyPage /></StudentRoleRoute>} />
          <Route path="/fault" element={<StudentRoleRoute><FaultPage /></StudentRoleRoute>} />
          <Route path="/flight" element={<StudentRoleRoute><FlightPage /></StudentRoleRoute>} />
          <Route path="/scenarios" element={<StudentRoleRoute><ScenariosPage /></StudentRoleRoute>} />
          <Route path="/scenarios/crop-protection" element={<StudentRoleRoute><CropProtectionPage /></StudentRoleRoute>} />
          <Route path="/scenarios/surveying" element={<StudentRoleRoute><SurveyingPage /></StudentRoleRoute>} />
          <Route path="/scenarios/drone-football" element={<StudentRoleRoute><DroneFootballPage /></StudentRoleRoute>} />
          <Route path="/learning" element={<StudentRoleRoute><LearningPage /></StudentRoleRoute>} />
          <Route path="/assignments/:assignmentId" element={<StudentRoleRoute><StudentAssignmentPage /></StudentRoleRoute>} />
          <Route path="/teacher" element={<TeacherRoleRoute><TeacherDashboardPage /></TeacherRoleRoute>} />
          <Route path="/teacher/classes" element={<TeacherRoleRoute><TeacherClassesPage /></TeacherRoleRoute>} />
          <Route path="/teacher/classes/:id" element={<TeacherRoleRoute><TeacherClassDetailPage /></TeacherRoleRoute>} />
          <Route path="/teacher/tasks" element={<TeacherRoleRoute><TeacherAssignmentsPage /></TeacherRoleRoute>} />
          <Route path="/teacher/tasks/:id" element={<TeacherRoleRoute><TeacherAssignmentDetailPage /></TeacherRoleRoute>} />
          <Route path="/teacher/students/:studentId" element={<TeacherRoleRoute><TeacherStudentDetailPage /></TeacherRoleRoute>} />
          <Route path="/teacher/students/:studentId" element={<TeacherRoleRoute><TeacherStudentDetailPage /></TeacherRoleRoute>} />
          <Route
            path="/change-password"
            element={<ProtectedRoute allowPasswordReset><ChangePasswordPage /></ProtectedRoute>}
          />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default App;
