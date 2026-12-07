import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';

import AppLayout from './components/layout/AppLayout';
import Home from './pages/Home';
import NewTicket from './pages/NewTicket';
import TicketList from './pages/TicketList';
import TicketDetail from './pages/TicketDetail';
import TechPanel from './pages/TechPanel';
import ManagerDashboard from './pages/ManagerDashboard';
import Reports from './pages/Reports';
import ManagementReport from './pages/ManagementReport';
import UserAdmin from './pages/UserAdmin';
import SectorAdmin from './pages/SectorAdmin';
import MeetingRoomPage from './pages/MeetingRoomPage.jsx';
import MeetingRoomAdmin from './pages/MeetingRoomAdmin';
import AuditLogPage from './pages/AuditLogPage';
import PedidoSaida from './pages/PedidoSaida';
import ValidarSaida from './pages/ValidarSaida';
import InventoryLayout from './components/inventory/InventoryLayout';
import InventoryDashboard from './pages/inventory/InventoryDashboard';
import AssetList from './pages/inventory/AssetList';
import AssetForm from './pages/inventory/AssetForm';
import AssetDetail from './pages/inventory/AssetDetail';
import MaintenanceList from './pages/inventory/MaintenanceList';
import MovementList from './pages/inventory/MovementList';
import AuditoryPage from './pages/inventory/AuditoryPage';
import TermList from './pages/inventory/TermList';
import InventoryReports from './pages/inventory/InventoryReports';
import InventoryImport from './pages/inventory/InventoryImport';
import FleetLayout from './components/fleet/FleetLayout';
import FleetHome from './pages/fleet/FleetHome';
import FleetRequests from './pages/fleet/FleetRequests';
import FleetVehicles from './pages/fleet/FleetVehicles';
import FleetDrivers from './pages/fleet/FleetDrivers';
import FleetAccess from './pages/fleet/FleetAccess';
import FleetAudit from './pages/fleet/FleetAudit';
import FleetOps from './pages/fleet/FleetOps';
import VehicleRequestPage from './pages/fleet/VehicleRequestPage';
import DriverLayout from './components/fleet/DriverLayout';
import DriverHome from './pages/fleet/DriverHome';
import DriverTrip from './pages/fleet/DriverTrip';
import DriverChecklist from './pages/fleet/DriverChecklist';
import DriverFuel from './pages/fleet/DriverFuel';
import DriverIncident from './pages/fleet/DriverIncident';
import DriverAssistant from './pages/fleet/DriverAssistant';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/novo-chamado" element={<NewTicket />} />
        <Route path="/chamados" element={<TicketList />} />
        <Route path="/chamado/:id" element={<TicketDetail />} />
        <Route path="/painel-tecnico" element={<TechPanel />} />
        <Route path="/dashboard" element={<ManagerDashboard />} />
        <Route path="/relatorios" element={<Reports />} />
        <Route path="/relatorios-gerenciais" element={<ManagementReport />} />
        <Route path="/usuarios" element={<UserAdmin />} />
        <Route path="/setores" element={<SectorAdmin />} />
        <Route path="/sala-reuniao" element={<MeetingRoomPage />} />
        <Route path="/sala-reuniao/admin" element={<MeetingRoomAdmin />} />
        <Route path="/auditoria" element={<AuditLogPage />} />
        <Route path="/pedido-saida" element={<PedidoSaida />} />
        {/* Inventário TI — with own layout */}
        <Route path="/inventario" element={<InventoryLayout />}>
          <Route index element={<InventoryDashboard />} />
          <Route path="ativos" element={<AssetList />} />
          <Route path="ativos/novo" element={<AssetForm />} />
          <Route path="ativos/:id" element={<AssetDetail />} />
          <Route path="ativos/:id/editar" element={<AssetForm />} />
          <Route path="manutencao" element={<MaintenanceList />} />
          <Route path="movimentacoes" element={<MovementList />} />
          <Route path="auditoria" element={<AuditoryPage />} />
          <Route path="termos" element={<TermList />} />
          <Route path="relatorios" element={<InventoryReports />} />
          <Route path="importar" element={<InventoryImport />} />
        </Route>
        {/* Driver-Nortefilm — módulo de frota com permissões próprias */}
        <Route path="/frota" element={<FleetLayout />}>
          <Route index element={<FleetHome />} />
          <Route path="solicitacoes" element={<FleetRequests />} />
          <Route path="veiculos" element={<FleetVehicles />} />
          <Route path="motoristas" element={<FleetDrivers />} />
          <Route path="acessos" element={<FleetAccess />} />
          <Route path="auditoria" element={<FleetAudit />} />
          <Route path="operacoes" element={<FleetOps />} />
        </Route>
        {/* Área operacional do motorista — perfil de frota Motorista */}
        <Route path="/frota/motorista" element={<DriverLayout />}>
          <Route index element={<DriverHome />} />
          <Route path="viagem/:tripId" element={<DriverTrip />} />
          <Route path="checklist/:tripId/:tipo" element={<DriverChecklist />} />
          <Route path="abastecimento/:tripId" element={<DriverFuel />} />
          <Route path="ocorrencia/:tripId" element={<DriverIncident />} />
          <Route path="assistente" element={<DriverAssistant />} />
        </Route>
        {/* Solicitação de veículo — qualquer usuário autenticado */}
        <Route path="/frota/solicitar" element={<VehicleRequestPage />} />
      </Route>
      <Route path="/validar-saida/:id" element={<ValidarSaida />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App