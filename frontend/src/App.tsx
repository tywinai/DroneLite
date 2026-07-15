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
import { ProtectedRoute } from '@/components/ui/ProtectedRoute';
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
          <Route path="/structure" element={<ProtectedRoute><StructurePage /></ProtectedRoute>} />
          <Route path="/components" element={<ProtectedRoute><StructurePage /></ProtectedRoute>} />
          <Route path="/circuit" element={<ProtectedRoute><CircuitPage /></ProtectedRoute>} />
          <Route path="/assembly" element={<ProtectedRoute><AssemblyPage /></ProtectedRoute>} />
          <Route path="/fault" element={<ProtectedRoute><FaultPage /></ProtectedRoute>} />
          <Route path="/flight" element={<ProtectedRoute><FlightPage /></ProtectedRoute>} />
          <Route path="/learning" element={<ProtectedRoute><LearningPage /></ProtectedRoute>} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default App;
