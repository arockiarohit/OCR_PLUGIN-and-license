document.addEventListener('DOMContentLoaded', () => {
    const tableBody = document.getElementById('licenseTableBody');
    const modal = document.getElementById('addClientModal');
    const openBtn = document.getElementById('openAddModalBtn');
    const closeBtn = document.getElementById('closeModalBtn');
    const cancelBtn = document.getElementById('cancelModalBtn');
    const form = document.getElementById('addClientForm');

    // Fetch and display licenses
    async function loadLicenses() {
        try {
            const response = await fetch('/api/licenses');
            if (!response.ok) {
                if(response.status === 401) {
                    alert("Authentication required. Please refresh and login.");
                    return;
                }
                throw new Error('Failed to fetch licenses');
            }
            
            const data = await response.json();
            renderTable(data);
        } catch (error) {
            console.error(error);
            tableBody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#EF4444;">Error loading data.</td></tr>`;
        }
    }

    function renderTable(licenses) {
        window.currentLicenses = licenses;
        tableBody.innerHTML = '';
        const today = new Date().toISOString().split('T')[0];

        let total = 0;
        let active = 0;
        let expired = 0;

        const entries = Object.entries(licenses);
        total = entries.length;

        if (total === 0) {
            tableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-tertiary);padding:3rem;">No clients provisioned yet. Click 'New Client' to begin.</td></tr>`;
            document.getElementById('totalClientsCount').innerText = '0';
            document.getElementById('activeClientsCount').innerText = '0';
            document.getElementById('expiredClientsCount').innerText = '0';
            return;
        }

        for (const [machineId, details] of entries) {
            let statusClass = 'status-active';
            let displayStatus = details.status.toUpperCase();
            let isExpired = false;

            if (details.status.toLowerCase() !== 'active') {
                statusClass = 'status-disabled';
            } else if (today > details.valid_to) {
                statusClass = 'status-expired';
                displayStatus = 'EXPIRED';
                isExpired = true;
                expired++;
            } else if (today < details.valid_from) {
                statusClass = 'status-disabled';
                displayStatus = 'PENDING';
            } else {
                active++;
            }

            // Format dates nicely
            const fromDateFormatted = formatDate(details.valid_from);
            const toDateFormatted = formatDate(details.valid_to);

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="client-name-cell">${escapeHtml(details.client_name)}</td>
                <td><span class="code-pill">${escapeHtml(machineId)}</span></td>
                <td>
                    <div style="display: flex; flex-direction: row; align-items: center; gap: 8px;">
                        <span style="font-size: 0.85rem; color: var(--text-primary);">
                            ${fromDateFormatted}
                        </span>
                        <span style="color: var(--text-tertiary); font-size: 0.8rem;">&rarr;</span>
                        <span style="font-size: 0.85rem; font-weight: 600; ${isExpired ? 'color: var(--danger)' : 'color: var(--text-primary)'}">
                            ${toDateFormatted}
                        </span>
                    </div>
                </td>
                <td><span style="color:${details.website ? 'var(--primary)' : 'var(--text-tertiary)'}; font-weight: 500;">${escapeHtml(details.website || 'Any Domain')}</span></td>
                <td><span class="status-badge ${statusClass}">${displayStatus}</span></td>
                <td class="text-right">
                    <div class="action-buttons">
                        <button class="btn-secondary-sm" onclick="editLicense('${escapeHtml(machineId)}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 4px; vertical-align: text-bottom;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            Edit
                        </button>
                        <button class="btn-danger-sm" onclick="deleteLicense('${escapeHtml(machineId)}')">Delete</button>
                    </div>
                </td>
            `;
            tableBody.appendChild(tr);
        }

        // Update Stats
        document.getElementById('totalClientsCount').innerText = total;
        document.getElementById('activeClientsCount').innerText = active;
        document.getElementById('expiredClientsCount').innerText = expired;
    }

    // Modal Logic
    openBtn.addEventListener('click', () => {
        form.reset();
        document.getElementById('machineId').readOnly = false;
        document.querySelector('.modal-header h2').innerText = "Register New Client";
        document.querySelector('.form-actions button[type="submit"]').innerText = "Provision License";
        modal.classList.add('active');
    });
    closeBtn.addEventListener('click', () => modal.classList.remove('active'));
    cancelBtn.addEventListener('click', () => modal.classList.remove('active'));

    // Form Submit
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const payload = {
            client_name: document.getElementById('clientName').value,
            machine_id: document.getElementById('machineId').value,
            valid_from: document.getElementById('validFrom').value,
            valid_to: document.getElementById('validTo').value,
            status: "active",
            website: document.getElementById('website').value || null
        };

        const isEdit = document.getElementById('machineId').readOnly;
        try {
            const response = await fetch('/api/licenses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                form.reset();
                modal.classList.remove('active');
                loadLicenses(); // Refresh table
                showToast(isEdit ? "License updated successfully" : "Client provisioned successfully", "success");
            } else {
                const err = await response.json();
                showToast(`Error: ${err.detail}`, "error");
            }
        } catch (error) {
            console.error(error);
            showToast("An error occurred while saving.", "error");
        }
    });

    // Delete Logic (Global for inline onclick)
    window.deleteLicense = async function(machineId) {
        if (!confirm(`Are you sure you want to completely delete the license for ${machineId}? This cannot be undone.`)) {
            return;
        }

        try {
            const response = await fetch(`/api/licenses/${machineId}`, { method: 'DELETE' });
            if (response.ok) {
                loadLicenses(); // Refresh table
                showToast("License deleted successfully.", "success");
            } else {
                showToast("Failed to delete license.", "error");
            }
        } catch (error) {
            console.error(error);
            showToast("An error occurred while deleting.", "error");
        }
    };

    window.editLicense = function(machineId) {
        const details = window.currentLicenses[machineId];
        if(!details) return;
        
        document.getElementById('clientName').value = details.client_name;
        document.getElementById('machineId').value = machineId;
        document.getElementById('machineId').readOnly = true;
        
        document.getElementById('validFrom').value = details.valid_from;
        document.getElementById('validTo').value = details.valid_to;
        document.getElementById('website').value = details.website || "";
        
        document.querySelector('.modal-header h2').innerText = "Edit Client";
        document.querySelector('.form-actions button[type="submit"]').innerText = "Save Changes";
        
        modal.classList.add('active');
    };

    // Helper
    function escapeHtml(unsafe) {
        if (!unsafe) return "";
        return unsafe
             .replace(/&/g, "&amp;")
             .replace(/</g, "&lt;")
             .replace(/>/g, "&gt;")
             .replace(/"/g, "&quot;")
             .replace(/'/g, "&#039;");
    }

    function formatDate(dateString) {
        if (!dateString) return "N/A";
        const date = new Date(dateString);
        if (isNaN(date)) return dateString;
        const options = { year: 'numeric', month: 'short', day: '2-digit' };
        return date.toLocaleDateString('en-US', options); // e.g. "Jan 01, 2024"
    }

    // Toast Notifications
    window.showToast = function(message, type = "success") {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let iconHtml = '';
        if (type === 'success') {
            iconHtml = `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`;
        } else if (type === 'error') {
            iconHtml = `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
        } else {
            iconHtml = `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
        }

        toast.innerHTML = `
            ${iconHtml}
            <span>${escapeHtml(message)}</span>
        `;
        
        container.appendChild(toast);

        // Animate in
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        // Remove after 3 seconds
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                if(container.contains(toast)) {
                    container.removeChild(toast);
                }
            }, 400); // Wait for transition
        }, 3000);
    }

    // Init
    loadLicenses();
});
