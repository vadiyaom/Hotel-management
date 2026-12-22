import { Outlet, Link } from 'react-router-dom';
import { Building2, Mail, MapPin, Phone } from 'lucide-react';
import Navbar from '../components/Navbar.jsx';

export default function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="md:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2.5 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Building2 className="h-5 w-5" />
              </span>
              <span className="text-lg font-bold tracking-tight">Aurelia Grand Hotel</span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              Contemporary luxury stays paired with seamless online booking, transparent GST billing,
              instant PDF invoices, and dedicated 24/7 concierge support.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Quick Links
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/rooms" className="transition hover:text-white">
                  Browse Rooms
                </Link>
              </li>
              <li>
                <Link to="/offers" className="transition hover:text-white">
                  Special Offers & Coupons
                </Link>
              </li>
              <li>
                <Link to="/#reviews" className="transition hover:text-white">
                  Guest Reviews
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition hover:text-white">
                  Contact & Support
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Reach Us
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-400">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                <span>42 MG Road, Indiranagar, Bengaluru 560038</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-indigo-400" />
                <span>+91 80 4123 9900</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-indigo-400" />
                <span>concierge@aureliagrand.in</span>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 px-4 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} Aurelia Grand Hotel. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
