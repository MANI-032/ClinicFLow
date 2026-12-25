import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { WhatsAppAlertPanel } from './components/whatsapp/WhatsAppAlertPanel';
import { WhatsAppAlertProvider } from './context/WhatsAppAlertContext';
import { AdminPage } from './pages/AdminPage';
import { BookingPage } from './pages/BookingPage';
import { CheckInPage } from './pages/CheckInPage';
import { ROICalculator } from './pages/ROICalculator';
import { TrackPage } from './pages/TrackPage';
import { TVDisplayPage } from './pages/TVDisplayPage';

export function App() {
  return (
    <WhatsAppAlertProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<BookingPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/roi" element={<ROICalculator />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/tv" element={<TVDisplayPage />} />
          <Route path="/checkin" element={<CheckInPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <WhatsAppAlertPanel />
      </BrowserRouter>
    </WhatsAppAlertProvider>
  );
}

export default App;
