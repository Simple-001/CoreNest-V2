
document.addEventListener('DOMContentLoaded', async () => {
    const nav = document.querySelector('.nav-right');

    if (!nav) return;

    // Remove the old profile menu
    const oldMenu = nav.querySelector('.profile-menu');

    if (oldMenu) oldMenu.remove();

    // Create a shared profile menu
    const menu = document.createElement('div');
    menu.className = 'cn-profile-menu';

    menu.innerHTML = `
        <button class="cn-profile-toggle"
                type="button"
                aria-label="Account menu"
                aria-expanded="false">
            <img src="/images/icons8-human-head-48.png"
                 alt="Profile">
        </button>

        <div class="cn-profile-panel" hidden>
            <div class="cn-account-info">
                <img src="/images/icons8-human-head-48.png"
                     alt="Profile">

                <strong id="cn-account-name">Loading...</strong>
                <span id="cn-account-email"></span>
                <span id="cn-account-status"></span>
            </div>

            <div class="cn-account-actions"></div>
        </div>
    `;

    nav.appendChild(menu);

    const toggle = menu.querySelector('.cn-profile-toggle');
    const panel = menu.querySelector('.cn-profile-panel');
    const name = menu.querySelector('#cn-account-name');
    const email = menu.querySelector('#cn-account-email');
    const status = menu.querySelector('#cn-account-status');
    const actions = menu.querySelector('.cn-account-actions');

    function setOpen(open) {
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
    }

    // Open and close dropdown
    toggle.addEventListener('click', () => {
        setOpen(panel.hidden);
    });

    document.addEventListener('click', event => {
        if (!menu.contains(event.target)) {
            setOpen(false);
        }
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            setOpen(false);
        }
    });

    // Display guest account
    function showGuest() {
        name.textContent = 'Guest';
        email.textContent = '';
        status.textContent = 'Not logged in';

        actions.innerHTML = `
            <a href="/login.html">Login</a>
            <a href="/register.html">Create Account</a>
        `;
    }

    // Retrieve logged-in user from backend
    try {
        const response = await fetch('/api/me', {
            credentials: 'same-origin',
            cache: 'no-store'
        });

        if (response.status === 401) {
            showGuest();
            return;
        }

        if (!response.ok) {
            throw new Error('Unable to retrieve account');
        }

        const user = await response.json();

        name.textContent = user.name;
        email.textContent = user.email;
        status.textContent = '● Logged in';

        actions.innerHTML = `
            <button type="button" id="cn-logout">
                Logout
            </button>
        `;

        // Logout from the server session
        document.getElementById('cn-logout')
            .addEventListener('click', async () => {
                try {
                    const response = await fetch('/api/logout', {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({})
                    });

                    if (!response.ok) {
                        throw new Error('Logout failed');
                    }

                    window.location.href = '/login.html';

                } catch (error) {
                    alert(error.message);
                }
            });

    } catch (error) {
        console.error('Authentication error:', error);
        name.textContent = 'Account unavailable';
        status.textContent = 'Please refresh the page';
    }
});
