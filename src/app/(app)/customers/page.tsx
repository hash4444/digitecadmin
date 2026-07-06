import { CustomerLookup } from "@/components/customer-lookup";

export default function CustomersPage() {
  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900">Customers</h1>
      <p className="mt-1 text-sm text-gray-500">
        Search a customer to see their vehicles, service history, and loyalty balance.
      </p>
      <div className="mt-6">
        <CustomerLookup />
      </div>
    </div>
  );
}
