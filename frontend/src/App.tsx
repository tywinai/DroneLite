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

function App() {
  return (
    <HashRouter>
      <Routes>
        {/* 公开路由 */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<HomePage />} />

        {/* 主布局与受保护路由 */}
        <Route element={<MainLayout />}>
          <Route path="/structure" element={<StructurePage />} />
          <Route path="/components" element={<StructurePage />} />
          <Route path="/circuit" element={<CircuitPage />} />
          <Route path="/assembly" element={<AssemblyPage />} />
          <Route path="/fault" element={<FaultPage />} />
          <Route path="/flight" element={<FlightPage />} />
          <Route path="/learning" element={<LearningPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default App;
