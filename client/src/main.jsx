import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, Navigate } from 'react-router-dom';
import Verify from './Verify.jsx';
import { Login, Dashboard } from './Portal.jsx';
import './index.css';

const Nav = () => (
  <header className="bg-navy text-white">
    <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
      <Link to="/" className="font-display text-xl font-extrabold">CertChain</Link>
      <div className="flex gap-5 text-sm font-semibold">
        <Link to="/verify">Verify</Link>
        <Link to="/dashboard" className="text-teal-light">University portal</Link>
      </div>
    </nav>
  </header>
);

const steps = [
  ['The university issues', 'An approved university uploads the certificate PDF with the student’s details.'],
  ['The fingerprint goes on-chain', 'A SHA-256 hash of the file is written to Ethereum Sepolia. The PDF and student details are not.'],
  ['Anyone verifies', 'Upload the PDF or scan its QR code. A changed file produces a different hash and fails.'],
];

const Home = () => (
  <>
    <section className="bg-gradient-to-br from-navy to-navy-800 text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 lg:grid-cols-2 lg:py-24">
        <div className="rise">
          <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">Is that certificate real? Check in seconds.</h1>
          <p className="mt-5 max-w-lg text-lg text-slate-300">Universities record certificates on the blockchain. Employers confirm them without an account, a phone call or an email.</p>
          <Link to="/login" className="btn mt-8">Issue certificates</Link>
        </div>
        <div className="rise text-navy"><Verify compact /></div>
      </div>
    </section>
    <section className="mx-auto grid max-w-6xl gap-5 px-5 py-16 md:grid-cols-3">
      {steps.map(([title, text], i) => (
        <div key={title} className="card">
          <span className="font-display text-3xl font-extrabold text-teal">{i + 1}</span>
          <h2 className="mt-3 text-xl font-semibold">{title}</h2>
          <p className="mt-2 text-slate-600">{text}</p>
        </div>
      ))}
    </section>
  </>
);

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Nav />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/verify" element={<div className="mx-auto max-w-2xl px-5 py-12"><Verify /></div>} />
      <Route path="/verify/:hash" element={<div className="mx-auto max-w-2xl px-5 py-12"><Verify /></div>} />
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  </BrowserRouter>
);
