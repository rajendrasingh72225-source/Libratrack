
import { useState, useEffect } from "react";
import "./App.css";
import { supabase } from "./lib/supabase";

function App() {
  const [page, setPage] = useState("Dashboard");
  const [members, setMembers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    plan: "Full Day",
    joiningDate: "",
    dueDate: "",
  });

  const [feeForm, setFeeForm] = useState({
    memberId: "",
    month: "",
    amount: "",
    dueDate: "",
    paymentDate: "",
    mode: "Online",
    status: "Pending",
  });

  const [search, setSearch] = useState("");
  const [reportMonth, setReportMonth] = useState(
  new Date().toISOString().slice(0, 7)
);
  // Check login session
  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (!error) {
        setUser(data.session?.user ?? null);
      }
      setCheckingAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        setCheckingAuth(false);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);
  // Load members and fee records from Supabase
useEffect(() => {
  if (!user) return;

  async function loadData() {
    const { data: memberData, error: memberError } =
      await supabase.from("members").select("*");

    if (memberError) {
      alert("Members loading error: " + memberError.message);
      return;
    }

    const formattedMembers = memberData.map(m => ({
      id: m.id,
      name: m.name,
      mobile: m.mobile,
      plan: m.membership_type,
      monthlyFee: m.monthly_fee,
      joiningDate: m.joining_date,
      dueDate: m.due_date,
    }));

    setMembers(formattedMembers);

    const { data: paymentData, error: paymentError } =
      await supabase.from("fee_records").select("*, members(name)");

    if (paymentError) {
      alert("Fees loading error: " + paymentError.message);
      return;
    }

    const formattedPayments = paymentData.map(p => ({
      id: p.id,
      memberId: p.member_id,
      memberName: p.members?.name || "Unknown",
      month: p.month,
      amount: p.amount,
      dueDate: p.due_date,
      status: p.status,
      paymentDate: p.payment_date || "",
      mode: p.payment_mode || "Online",
    }));

    setPayments(formattedPayments);
  }

  loadData();
}, [user]);

  // Login
  async function handleLogin(e) {
    e.preventDefault();

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      alert(error.message);
    }
  }
// Forgot Password
async function handleForgotPassword() {
  if (!email) {
    alert("Please enter your registered email first!");
    return;
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });

  if (error) {
    alert("Error: " + error.message);
    return;
  }

  alert("Password reset link sent to your email!");
}
  // Logout
  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert(error.message);
    }
  }

  const fee = form.plan === "Full Day" ? 600 : 400;

  const totalPaid = payments
    .filter(p => p.status === "Paid")
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const totalPending = payments
    .filter(p => p.status === "Pending")
    .reduce((sum, p) => sum + Number(p.amount), 0);

  // Add member
 // Add member
async function addMember(e) {
  e.preventDefault();

  if (!form.name || !form.mobile || !form.joiningDate || !form.dueDate) {
    alert("Please fill all details");
    return;
  }

  const { data, error } = await supabase
    .from("members")
    .insert([{
      name: form.name,
      mobile: form.mobile,
      membership_type: form.plan,
      monthly_fee: fee,
      joining_date: form.joiningDate,
      due_date: form.dueDate,
    }])
    .select()
    .single();

  if (error) {
    alert("Error adding member: " + error.message);
    return;
  }

  setMembers([...members, {
    id: data.id,
    name: data.name,
    mobile: data.mobile,
    plan: data.membership_type,
    monthlyFee: data.monthly_fee,
    joiningDate: data.joining_date,
    dueDate: data.due_date,
  }]);

  setForm({
    name: "",
    mobile: "",
    plan: "Full Day",
    joiningDate: "",
    dueDate: "",
  });

  alert("Member saved successfully!");
}
  

  // Add fee record
  // Add fee record
async function addPayment(e) {
  e.preventDefault();

  if (!feeForm.memberId || !feeForm.month || !feeForm.dueDate) {
    alert("Please fill all required details");
    return;
  }

  const member = members.find(
    m => m.id === Number(feeForm.memberId)
  );

  if (!member) {
    alert("Member not found");
    return;
  }

  const paymentDate =
    feeForm.status === "Paid"
      ? feeForm.paymentDate || new Date().toISOString().slice(0, 10)
      : null;

  const paymentMode =
    feeForm.status === "Paid" ? feeForm.mode : null;

  const { data, error } = await supabase
    .from("fee_records")
    .insert([{
      member_id: member.id,
      month: feeForm.month,
      amount: Number(member.monthlyFee),
      due_date: feeForm.dueDate,
      status: feeForm.status,
      payment_date: paymentDate,
      payment_mode: paymentMode,
    }])
    .select("*, members(name)")
    .single();

  if (error) {
    alert("Error saving fee record: " + error.message);
    return;
  }

  setPayments([...payments, {
    id: data.id,
    memberId: data.member_id,
    memberName: data.members?.name || member.name,
    month: data.month,
    amount: data.amount,
    dueDate: data.due_date,
    status: data.status,
    paymentDate: data.payment_date || "",
    mode: data.payment_mode || "-",
  }]);

  setFeeForm({
    memberId: "",
    month: "",
    amount: "",
    dueDate: "",
    paymentDate: "",
    mode: "Online",
    status: "Pending",
  });

  alert("Fee record saved successfully!");
}

  
 // Update payment status
async function updateStatus(id, status, mode = "Offline") {
  const paymentDate =
    status === "Paid"
      ? new Date().toISOString().slice(0, 10)
      : null;

  const { error } = await supabase
    .from("fee_records")
    .update({
      status: status,
      payment_date: paymentDate,
      payment_mode: status === "Paid" ? mode : null,
    })
    .eq("id", id);

  if (error) {
    alert("Error updating payment: " + error.message);
    return;
  }

  setPayments(
    payments.map((p) =>
      p.id === id
        ? {
            ...p,
            status,
            paymentDate: paymentDate || "",
            mode: status === "Paid" ? mode : "-",
          }
        : p
    )
  );

  alert("Payment status updated!");
}
  

 // Edit member
async function editMember(id) {
  const member = members.find(m => m.id === id);

  const name = prompt("Enter member name:", member.name);
  if (name === null) return;

  const mobile = prompt("Enter mobile number:", member.mobile);
  if (mobile === null) return;

  const plan = prompt(
    "Enter plan: Full Day or Half Day",
    member.plan
  );
  if (plan === null) return;

  if (plan !== "Full Day" && plan !== "Half Day") {
    alert("Please enter Full Day or Half Day");
    return;
  }

  const dueDate = prompt("Enter due date (YYYY-MM-DD):", member.dueDate);
  if (dueDate === null) return;

  const monthlyFee = plan === "Full Day" ? 600 : 400;

  const { error } = await supabase
    .from("members")
    .update({
      name,
      mobile,
      membership_type: plan,
      monthly_fee: monthlyFee,
      due_date: dueDate,
    })
    .eq("id", id);

  if (error) {
    alert("Error updating member: " + error.message);
    return;
  }

  setMembers(members.map(m =>
    m.id === id
      ? { ...m, name, mobile, plan, monthlyFee, dueDate }
      : m
  ));

  alert("Member updated successfully!");
}


  // Delete member
  // Delete member
  function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function printReceipt(p) {
  const receiptWindow = window.open("", "_blank", "width=600,height=700");

  if (!receiptWindow) {
    alert("Please allow pop-ups to print the receipt.");
    return;
  }

  receiptWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Fee Receipt</title>
      <style>
        body {
  font-family: Arial, sans-serif;
  padding: 30px;
  background: #f5f5f5;
  color: #222;
}

.receipt {
  max-width: 420px;
  margin: auto;
  background: white;
  border: 2px solid #333;
  padding: 25px;
  border-radius: 8px;
}

h1 {
  text-align: center;
  margin-bottom: 5px;
  letter-spacing: 2px;
}

.center {
  text-align: center;
}

.row {
  display: flex;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid #ddd;
}

.amount {
  font-size: 20px;
  font-weight: bold;
  color: #167344;
}

button {
  display: block;
  margin: 25px auto 0;
  padding: 10px 25px;
  cursor: pointer;
}

@media print {
  body {
    background: white;
    padding: 0;
  }

  button {
    display: none;
  }

    .receipt {
    border: 1px solid #333;
  }
}
      </style>
    </head>

    
    <body>
      <div class="receipt">
        <h1>LIBRATRACK</h1>
        <p class="center">LIBRARY FEE MANAGEMENT</p>
        <p class="center">Fee Payment Receipt</p>
        <div class="row"><span>Receipt No.</span><strong>${escapeHtml(p.id)}</strong></div>
        <div class="row"><span>Member Name</span><strong>${escapeHtml(p.memberName)}</strong></div>
        <div class="row"><span>Month</span><strong>${escapeHtml(p.month)}</strong></div>
        <div class="row"><span>Due Date</span><strong>${escapeHtml(p.dueDate)}</strong></div>
        <div class="row"><span>Payment Date</span><strong>${escapeHtml(p.paymentDate || "-")}</strong></div>
        <div class="row"><span>Payment Mode</span><strong>${escapeHtml(p.mode)}</strong></div>
        <div class="row"><span>Status</span><strong>${escapeHtml(p.status)}</strong></div>
        <div class="row amount"><span>Amount Paid</span><strong>₹${escapeHtml(p.amount)}</strong></div>
        <p class="center">Thank you!</p>
        <div style="margin-top: 50px; text-align: right;">
       <p>_____________________</p>
       <p>Authorized Signature</p>
       </div>
        <button onclick="window.print()">Print</button>
      </div>
    </body>
    </html>
  `);

  receiptWindow.document.close();
}
async function deleteMember(id) {
  if (confirm("Delete this member?")) {
    const { error } = await supabase
      .from("members")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Error deleting member: " + error.message);
      return;
    }

    setMembers(members.filter(m => m.id !== id));
    setPayments(payments.filter(p => p.memberId !== id));

    alert("Member deleted successfully!");
  }
}

  const menu = [
    "Dashboard",
    "Members",
    "Fee Records",
    "Pending Fees",
    "Payment History",
    "Monthly Report",
    "Change Password",
  ];

  const filteredPayments = payments.filter(p =>
    p.memberName.toLowerCase().includes(search.toLowerCase())
  );
const monthlyPayments = payments.filter(p =>
  p.month === reportMonth
);

const monthlyCollected = monthlyPayments
  .filter(p => p.status === "Paid")
  .reduce((total, p) => total + Number(p.amount), 0);

const monthlyPending = monthlyPayments
  .filter(p => p.status === "Pending")
  .reduce((total, p) => total + Number(p.amount), 0);

const onlineCollection = monthlyPayments
  .filter(p => p.status === "Paid" && p.mode === "Online")
  .reduce((total, p) => total + Number(p.amount), 0);

const offlineCollection = monthlyPayments
  .filter(p => p.status === "Paid" && p.mode === "Offline")
  .reduce((total, p) => total + Number(p.amount), 0);
  // Loading screen
  if (checkingAuth) {
    return <div className="login-container">Loading LibraTrack...</div>;
  }

  // Login screen
  if (!user) {
    return (
      <div className="login-container">
        <div className="welcome-card">
          <h1>📚 LibraTrack</h1>
          <h2>Admin Login</h2>
          <p>Login to manage your library fees.</p>

          <form onSubmit={handleLogin} className="member-form">
            <label>Email Address</label>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />

            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />

            <button type="submit" className="add-btn">
              Login
            </button>
            <button
  type="button"
  onClick={handleForgotPassword}
  style={{
    background: "none",
    border: "none",
    color: "#2563eb",
    cursor: "pointer",
    marginTop: "12px",
    textDecoration: "underline",
  }}
>
  Forgot Password?
</button>
          </form>
        </div>
      </div>
    );
  }

  // Main application
  return (
    <div className="app">
      <aside className="sidebar">
        <h2>📚 LibraTrack</h2>
        <p className="side-label">MAIN MENU</p>

        {menu.map(item => (
          <button
            key={item}
            className={page === item ? "active" : ""}
            onClick={() => setPage(item)}
          >
            {item}
          </button>
        ))}

        <div className="sidebar-bottom">
          Library Fee Management
        </div>
      </aside>

      <main className="main">
        <header>
          <div>
            <h1>{page}</h1>
            <p>Library Fee Management System</p>
          </div>

          <div className="admin">
            👤 Admin
            <button onClick={handleLogout}>Logout</button>
          </div>
        </header>

        {/* Dashboard */}
        {page === "Dashboard" && (
          <>
            <h2 className="section-title">Fee Overview</h2>

            <div className="stats">
              <div className="stat-card">
                <span>Total Members</span>
                <h2>{members.length}</h2>
              </div>

              <div className="stat-card">
                <span>Total Collected</span>
                <h2>₹{totalPaid}</h2>
              </div>

              <div className="stat-card">
                <span>Pending Fees</span>
                <h2>₹{totalPending}</h2>
              </div>

              <div className="stat-card">
                <span>Full Day Members</span>
                <h2>{members.filter(m => m.plan === "Full Day").length}</h2>
              </div>
            </div>

            <div className="welcome-card">
              <h2>Welcome to LibraTrack!</h2>
              <p>Manage members, monthly fees and payments easily.</p>
              <p>Full Day: ₹600 | Half Day: ₹400</p>
            </div>
          </>
        )}

        {/* Members */}
        {page === "Members" && (
          <>
            <div className="welcome-card">
              <h2>Add New Member</h2>

              <form onSubmit={addMember} className="member-form">
                <label>Member Name</label>
                <input
                  value={form.name}
                  onChange={e => setForm({...form, name: e.target.value})}
                  placeholder="Enter name"
                  required
                />

                <label>Mobile Number</label>
                <input
                  value={form.mobile}
                  onChange={e => setForm({...form, mobile: e.target.value})}
                  placeholder="Enter mobile number"
                  required
                />

                <label>Membership Type</label>
                <select
                  value={form.plan}
                  onChange={e => setForm({...form, plan: e.target.value})}
                >
                  <option>Full Day</option>
                  <option>Half Day</option>
                </select>

                <label>Monthly Fee</label>
                <input value={`₹${fee}`} readOnly />

                <label>Joining Date</label>
                <input
                  type="date"
                  value={form.joiningDate}
                  onChange={e => setForm({...form, joiningDate: e.target.value})}
                  required
                />

                <label>First Due Date</label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={e => setForm({...form, dueDate: e.target.value})}
                  required
                />

                <button className="add-btn" type="submit">
                  + Add Member
                </button>
              </form>
            </div>

            <div className="welcome-card">
              <h2>All Members ({members.length})</h2>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Mobile</th>
                      <th>Plan</th>
                      <th>Fee</th>
                      <th>Joining</th>
                      <th>Due Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {members.map(m => (
                      <tr key={m.id}>
                        <td>{m.name}</td>
                        <td>{m.mobile}</td>
                        <td>{m.plan}</td>
                        <td>₹{m.monthlyFee}</td>
                        <td>{m.joiningDate}</td>
                        <td>{m.dueDate}</td>
                        
                          
                            
                           <td>
  <button
    className="add-btn"
    onClick={() => editMember(m.id)}
    style={{ marginRight: "8px" }}
  >
    Edit
  </button>

  <button
    className="delete-btn"
    onClick={() => deleteMember(m.id)}
  >
    Delete
  </button>
</td>
                          
                            
                          
                        
                      </tr>
                    ))}

                    {members.length === 0 && (
                      <tr>
                        <td colSpan="7">No members yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
{/* Monthly Report */}
{page === "Monthly Report" && (
  <div className="welcome-card">
    <h2>Monthly Fee Report</h2>

    <label>Select Month</label>
    <input
      type="month"
      value={reportMonth}
      onChange={e => setReportMonth(e.target.value)}
    />

    <div className="stats-grid">
      <div className="stat-card">
        <h3>Total Collection</h3>
        <h2>₹{monthlyCollected}</h2>
      </div>

      <div className="stat-card">
        <h3>Pending Fees</h3>
        <h2>₹{monthlyPending}</h2>
      </div>

      <div className="stat-card">
        <h3>Online Collection</h3>
        <h2>₹{onlineCollection}</h2>
      </div>

      <div className="stat-card">
        <h3>Offline Collection</h3>
        <h2>₹{offlineCollection}</h2>
      </div>
    </div>

    <h3>Monthly Fee Details</h3>

    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Member Name</th>
            <th>Month</th>
            <th>Amount</th>
            <th>Status</th>
            <th>Payment Mode</th>
          </tr>
        </thead>

        <tbody>
          {monthlyPayments.map(p => (
            <tr key={p.id}>
              <td>{p.memberName}</td>
              <td>{p.month}</td>
              <td>₹{p.amount}</td>
              <td>{p.status}</td>
              <td>{p.mode}</td>
            </tr>
          ))}

          {monthlyPayments.length === 0 && (
            <tr>
              <td colSpan="5">No fee records for this month.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </div>
)}
{/* Change Password */}
{page === "Change Password" && (
  <div className="welcome-card">
    <h2>Change Admin Password</h2>

    <form
      className="member-form"
      onSubmit={async (e) => {
        e.preventDefault();

        if (newPassword !== confirmPassword) {
          alert("Passwords do not match!");
          return;
        }

        if (newPassword.length < 6) {
          alert("Password must be at least 6 characters!");
          return;
        }

        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });

        if (error) {
          alert("Error: " + error.message);
          return;
        }

        alert("Password changed successfully!");

        setNewPassword("");
        setConfirmPassword("");
      }}
    >
      <label>New Password</label>
      <input
        type="password"
        value={newPassword}
        onChange={e => setNewPassword(e.target.value)}
        placeholder="Enter new password"
        required
      />

      <label>Confirm New Password</label>
      <input
        type="password"
        value={confirmPassword}
        onChange={e => setConfirmPassword(e.target.value)}
        placeholder="Confirm new password"
        required
      />

      <button type="submit" className="add-btn">
        Update Password
      </button>
    </form>
  </div>
)}
        {/* Fee Records */}
        {page === "Fee Records" && (
          <div className="welcome-card">
            <h2>Add Monthly Fee Record</h2>

            <form onSubmit={addPayment} className="member-form">
              <label>Select Member</label>
              <select
                value={feeForm.memberId}
                onChange={e => {
                  const m = members.find(x => x.id === Number(e.target.value));
                  setFeeForm({
                    ...feeForm,
                    memberId: e.target.value,
                    amount: m ? m.monthlyFee : ""
                  });
                }}
                required
              >
                <option value="">Select Member</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name} - ₹{m.monthlyFee}
                  </option>
                ))}
              </select>

              <label>Month</label>
              <input
                type="month"
                value={feeForm.month}
                onChange={e => setFeeForm({...feeForm, month: e.target.value})}
                required
              />

              <label>Due Date</label>
              <input
                type="date"
                value={feeForm.dueDate}
                onChange={e => setFeeForm({...feeForm, dueDate: e.target.value})}
                required
              />

              <label>Payment Status</label>
              <select
                value={feeForm.status}
                onChange={e => setFeeForm({...feeForm, status: e.target.value})}
              >
                <option>Pending</option>
                <option>Paid</option>
              </select>

              {feeForm.status === "Paid" && (
                <>
                  <label>Payment Date</label>
                  <input
                    type="date"
                    value={feeForm.paymentDate}
                    onChange={e => setFeeForm({...feeForm, paymentDate: e.target.value})}
                  />

                  <label>Payment Mode</label>
                  <select
                    value={feeForm.mode}
                    onChange={e => setFeeForm({...feeForm, mode: e.target.value})}
                  >
                    <option>Online</option>
                    <option>Offline</option>
                  </select>
                </>
              )}

              <button className="add-btn" type="submit">
                Save Fee Record
              </button>
            </form>
          </div>
        )}

        {/* Pending Fees and Payment History */}
        {(page === "Pending Fees" || page === "Payment History") && (
          <div className="welcome-card">
            <h2>{page}</h2>

            <input
              placeholder="Search member name"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Month</th>
                    <th>Amount</th>
                    <th>Due Date</th>
                    <th>Status</th>
                    <th>Payment Date</th>
                    <th>Mode</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPayments
                    .filter(p =>
                      page === "Pending Fees"
                        ? p.status === "Pending"
                        : p.status === "Paid"
                    )
                    .map(p => (
                      <tr key={p.id}>
                        <td>{p.memberName}</td>
                        <td>{p.month}</td>
                        <td>₹{p.amount}</td>
                        <td>{p.dueDate}</td>
                        <td>{p.status}</td>
                        <td>{p.paymentDate || "-"}</td>
                        <td>{p.mode}</td>
                        <td>
                          {p.status === "Pending" && (
                            <>
                              <select
                                id={`mode-${p.id}`}
                                defaultValue="Offline"
                                style={{ marginRight: "8px", padding: "6px" }}
                              >
                                <option value="Online">Online</option>
                                <option value="Offline">Offline</option>
                              </select>

                              <button
                                className="add-btn"
                                onClick={() => {
                                  const mode = document.getElementById(`mode-${p.id}`).value;
                                  updateStatus(p.id, "Paid", mode);
                                }}
                              >
                                Mark Paid
                              </button>
                            </>
                          )}
                          {p.status === "Paid" && (
                            <button
                              className="add-btn"
                              onClick={() => printReceipt(p)}
                            >
                              Print Receipt
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}

                  {filteredPayments.filter(p =>
                    page === "Pending Fees"
                      ? p.status === "Pending"
                      : p.status === "Paid"
                  ).length === 0 && (
                    <tr>
                      <td colSpan="8">No records found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
