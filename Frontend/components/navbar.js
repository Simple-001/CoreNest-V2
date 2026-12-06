
(() => {
    const navbar = document.querySelector('nav');

    if (!navbar) return;

    const currentPage =
        window.location.pathname.split('/').pop() || 'index.html';

    const pages = [
        { name: 'Home', url: 'index.html' },
        { name: 'Testimonials', url: 'Reviews.html' },
        { name: 'Workout Generator', url: 'Generate.html' },
        { name: 'Progress Tracker', url: 'WeightLogger.html' },
        { name: 'Log Workouts', url: 'WorkoutLogger.html' }
    ];

    navbar.className = 'navbar cn-navbar';

    navbar.innerHTML = `
        <div class="nav-left">
            <a href="/index.html" class="logo">CoreNest</a>
        </div>

        <button class="cn-mobile-toggle"
                type="button"
                aria-label="Toggle navigation"
                aria-expanded="false">
            ☰
        </button>

        <div class="nav-right">
            ${pages.map(page => `
                <a href="/${page.url}"
                   class="navRight ${currentPage === page.url ? 'active' : ''}"
                   ${currentPage === page.url ? 'aria-current="page"' : ''}>
                    ${page.name}
                </a>
            `).join('')}
        </div>
    `;

    const toggle = navbar.querySelector('.cn-mobile-toggle');
    const menu = navbar.querySelector('.nav-right');

    toggle.addEventListener('click', () => {
        const open = menu.classList.toggle('cn-menu-open');

        toggle.setAttribute('aria-expanded', String(open));
    });

    menu.querySelectorAll('.navRight').forEach(link => {
        link.addEventListener('click', () => {
            menu.classList.remove('cn-menu-open');
            toggle.setAttribute('aria-expanded', 'false');
        });
    });
})();
