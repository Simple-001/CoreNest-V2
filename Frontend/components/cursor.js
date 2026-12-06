
document.addEventListener('DOMContentLoaded', () => {

    const desktop = window.matchMedia(
        '(hover: hover) and (pointer: fine)'
    );

    if (!desktop.matches) return;

    if (document.querySelector('.cn-cursor')) return;

    document.body.classList.add('cn-custom-cursor');

    const cursor = document.createElement('div');
    cursor.className = 'cn-cursor';
    cursor.setAttribute('aria-hidden', 'true');

    const glow = document.createElement('div');
    glow.className = 'cn-cursor-glow';
    glow.setAttribute('aria-hidden', 'true');

    document.body.appendChild(glow);
    document.body.appendChild(cursor);

    document.addEventListener('mousemove', event => {

        cursor.style.left = `${event.clientX}px`;
        cursor.style.top = `${event.clientY}px`;

        glow.style.left = `${event.clientX - 150}px`;
        glow.style.top = `${event.clientY - 150}px`;

        cursor.classList.add('cn-cursor-visible');
        glow.classList.add('cn-cursor-visible');

        const interactive = event.target.closest(
            'a, button, select, label, [role="button"]'
        );

        cursor.classList.toggle(
            'cn-cursor-hover',
            Boolean(interactive)
        );
    });

    function hideCursor() {
        cursor.classList.remove('cn-cursor-visible');
        glow.classList.remove('cn-cursor-visible');
    }

    document.addEventListener('mouseleave', hideCursor);
    window.addEventListener('blur', hideCursor);
});
