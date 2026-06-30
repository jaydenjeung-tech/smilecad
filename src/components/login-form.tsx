"use client";

import { useState } from "react";
import { loginAction } from "@/app/actions";

export function LoginForm() {
  const [error, setError] = useState("");

  async function handleSubmit(formData: FormData) {
    const result = await loginAction(formData);
    if (result?.error) setError(result.error);
  }

  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 flex-col justify-between bg-teal-700 p-12 text-white lg:flex">
        <div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 text-lg font-bold">
            SC
          </div>
          <h1 className="mt-8 text-4xl font-bold leading-tight">
            SmileCAD
            <br />
            B2B Portal
          </h1>
          <p className="mt-4 max-w-md text-teal-100">
            IDOC NT-TAINER order management between US lab and SmileCAD Korea
            manufacturing.
          </p>
        </div>
        <div className="space-y-4 text-sm text-teal-100">
          <div className="rounded-lg bg-white/10 p-4">
            <p className="font-semibold text-white">Workflow</p>
            <ol className="mt-2 list-inside list-decimal space-y-1">
              <li>US Lab submits orders online</li>
              <li>SmileCAD downloads STL filenames for production</li>
              <li>Cases manufactured in Korea</li>
              <li>Shipped back to US lab</li>
            </ol>
          </div>
        </div>
      </div>

      <div className="flex w-full flex-col justify-center px-8 lg:w-1/2 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <h2 className="text-2xl font-bold text-slate-900">Sign in</h2>
          <p className="mt-2 text-sm text-slate-500">
            Access the NT-TAINER order portal
          </p>

          <form action={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
                placeholder="you@company.com"
              />
            </div>
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Sign in
            </button>
          </form>

          <div className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">Sign in</p>
            <p className="mt-2">
              Use the <strong>same email and password</strong> as IDOC-ULTRAN CRM.
            </p>
            <p className="mt-2 text-slate-500">
              CRM <code>admin</code> / <code>director</code> accounts are
              automatically granted SmileCAD access.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
