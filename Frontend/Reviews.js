document.addEventListener('DOMContentLoaded', () => {
  const CATEGORY_LABELS = {
    workout_generator: 'Workout Generator',
    weight_logger: 'Weight Logger',
    workout_logger: 'Workout Logger',
    nutrition: 'Nutrition Center',
    overall: 'Overall CoreNest'
  };

  const RATING_LABELS = {
    1: '1 / 5 — Needs work',
    2: '2 / 5 — Fair',
    3: '3 / 5 — Solid',
    4: '4 / 5 — Great results',
    5: '5 / 5 — Life-changing'
  };

  const CURATED_SPOTLIGHTS = [
    {
      authorName: 'Aarav Mehta',
      roleOrGoal: 'Strength & Consistency',
      categoryLabel: 'Workout Generator',
      transformationHighlight: '+18 kg squat in 10 weeks',
      rating: 5,
      headline: 'No more wandering around the gym guessing what to do next.',
      message:
        'CoreNest built a routine around my schedule and break history. Having clear sets and reps took all the friction out of showing up.',
      createdAt: null
    },
    {
      authorName: 'Maya Chen',
      roleOrGoal: 'Body Recomposition',
      categoryLabel: 'Weight Logger',
      transformationHighlight: '-6.5 kg in 12 weeks',
      rating: 5,
      headline: 'The trend view stopped me from panicking over daily scale swings.',
      message:
        'Seeing my weekly average drop steadily kept me focused on habits instead of day-to-day noise.',
      createdAt: null
    },
    {
      authorName: 'Jordan Brooks',
      roleOrGoal: 'Home Fitness Return',
      categoryLabel: 'Overall CoreNest',
      transformationHighlight: '120-day active streak',
      rating: 5,
      headline: 'Everything I needed in one clean, distraction-free space.',
      message:
        'Coming back after a long break felt intimidating, but the progressive home workouts ramped me up safely without burnout.',
      createdAt: null
    }
  ];

  const state = {
    user: null,
    testimonials: [],
    selectedCategory: '',
    selectedRating: null,
    sort: 'newest',
    search: '',
    mineOnly: false,
    limit: 9,
    offset: 0,
    hasMore: false,
    editingId: null,
    selectedRatingInput: 5,
    confirmDeleteId: null
  };

  const els = {
    heroTrustText: document.getElementById('heroTrustText'),
    avgRatingValue: document.getElementById('avgRatingValue'),
    avgRatingStars: document.getElementById('avgRatingStars'),
    totalReviewsLabel: document.getElementById('totalReviewsLabel'),
    fiveStarPercentValue: document.getElementById('fiveStarPercentValue'),
    topCategoryValue: document.getElementById('topCategoryValue'),
    ratingBars: document.getElementById('ratingBars'),
    clearRatingBtn: document.getElementById('clearRatingBtn'),
    spotlightGrid: document.getElementById('spotlightGrid'),
    spotlightSourceBadge: document.getElementById('spotlightSourceBadge'),
    categoryPills: document.getElementById('categoryPills'),
    searchInput: document.getElementById('searchInput'),
    sortSelect: document.getElementById('sortSelect'),
    myStoriesToggle: document.getElementById('myStoriesToggle'),
    feedCountLabel: document.getElementById('feedCountLabel'),
    feedStatus: document.getElementById('feedStatus'),
    testimonialsGrid: document.getElementById('testimonialsGrid'),
    emptyState: document.getElementById('emptyState'),
    emptyStateText: document.getElementById('emptyStateText'),
    loadMoreWrap: document.getElementById('loadMoreWrap'),
    loadMoreBtn: document.getElementById('loadMoreBtn'),
    guestAuthNotice: document.getElementById('guestAuthNotice'),
    form: document.getElementById('testimonialForm'),
    formModeTitle: document.getElementById('formModeTitle'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),
    starPicker: document.getElementById('starPicker'),
    starPickerLabel: document.getElementById('starPickerLabel'),
    categoryInput: document.getElementById('categoryInput'),
    roleInput: document.getElementById('roleInput'),
    headlineInput: document.getElementById('headlineInput'),
    highlightInput: document.getElementById('highlightInput'),
    messageInput: document.getElementById('messageInput'),
    charCounter: document.getElementById('charCounter'),
    formFeedback: document.getElementById('formFeedback'),
    submitBtn: document.getElementById('submitTestimonialBtn'),
    previewAvatar: document.getElementById('previewAvatar'),
    previewAuthor: document.getElementById('previewAuthor'),
    previewGoal: document.getElementById('previewGoal'),
    previewCategory: document.getElementById('previewCategory'),
    previewHighlight: document.getElementById('previewHighlight'),
    previewStars: document.getElementById('previewStars'),
    previewHeadline: document.getElementById('previewHeadline'),
    previewMessage: document.getElementById('previewMessage')
  };

  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      }
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(data.message || 'Request failed');
      err.status = response.status;
      throw err;
    }
    return data;
  }

  function renderStarsText(rating) {
    const filled = Math.max(0, Math.min(5, Math.round(rating)));
    return '\u2605'.repeat(filled) + '\u2606'.repeat(5 - filled);
  }

  function getInitials(name) {
    const parts = String(name || 'CN').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CN';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatDate(isoString) {
    if (!isoString) return 'Featured Story';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  function showFeedStatus(message, type = '') {
    if (!message) {
      els.feedStatus.hidden = true;
      els.feedStatus.textContent = '';
      els.feedStatus.className = 'status-banner';
      return;
    }
    els.feedStatus.hidden = false;
    els.feedStatus.textContent = message;
    els.feedStatus.className = `status-banner ${type}`.trim();
  }

  function renderStats(stats) {
    const total = stats?.totalCount || 0;
    const avg = stats?.averageRating || 0;
    const fivePct = stats?.fiveStarPercentage || 0;

    els.avgRatingValue.textContent = total > 0 ? avg.toFixed(1) : '0.0';
    els.avgRatingStars.textContent = renderStarsText(total > 0 ? avg : 5);
    els.totalReviewsLabel.textContent =
      total === 1 ? '1 verified member story' : `${total} verified member stories`;
    els.fiveStarPercentValue.textContent = `${fivePct}%`;

    els.heroTrustText.textContent =
      total > 0
        ? `${avg.toFixed(1)} / 5 average from ${total} verified ${total === 1 ? 'member' : 'members'}`
        : 'Verified CoreNest Member Stories';

    const categoryEntries = Object.entries(stats?.categoryCounts || {});
    const topEntry = categoryEntries
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])[0];
    els.topCategoryValue.textContent = topEntry
      ? CATEGORY_LABELS[topEntry[0]] || topEntry[0]
      : 'All Features';

    els.clearRatingBtn.hidden = state.selectedRating === null;
    els.ratingBars.replaceChildren();

    for (let star = 5; star >= 1; star -= 1) {
      const count = stats?.ratingBreakdown?.[star] || 0;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;

      const rowBtn = document.createElement('button');
      rowBtn.type = 'button';
      rowBtn.className = `rating-bar-row${state.selectedRating === star ? ' active' : ''}`;
      rowBtn.setAttribute('aria-pressed', String(state.selectedRating === star));

      const label = document.createElement('span');
      label.className = 'bar-label';
      label.textContent = `${star} \u2605`;

      const track = document.createElement('div');
      track.className = 'bar-track';

      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      const countSpan = document.createElement('span');
      countSpan.className = 'bar-count';
      countSpan.textContent = String(count);

      rowBtn.append(label, track, countSpan);
      rowBtn.addEventListener('click', () => {
        state.selectedRating = state.selectedRating === star ? null : star;
        loadTestimonials(true);
      });

      els.ratingBars.appendChild(rowBtn);
    }
  }

  function buildTestimonialCard(item, { isSpotlight = false } = {}) {
    const card = document.createElement('article');
    card.className = isSpotlight ? 'spotlight-card' : 'testimonial-card';

    const top = document.createElement('div');
    top.className = 'card-top';

    const authorBlock = document.createElement('div');
    authorBlock.className = 'author-block';

    const avatar = document.createElement('div');
    avatar.className = 'avatar-circle';
    avatar.textContent = getInitials(item.authorName);

    const authorMeta = document.createElement('div');
    const authorName = document.createElement('h3');
    authorName.textContent = item.authorName;

    const goal = document.createElement('p');
    goal.className = 'author-goal';
    goal.textContent = item.roleOrGoal || 'CoreNest Member';

    authorMeta.append(authorName, goal);
    authorBlock.append(avatar, authorMeta);

    const verified = document.createElement('span');
    verified.className = 'verified-pill';
    verified.textContent = isSpotlight ? 'Spotlight' : 'Verified';

    top.append(authorBlock, verified);

    const badges = document.createElement('div');
    badges.className = 'card-badges';

    const catChip = document.createElement('span');
    catChip.className = 'category-chip';
    catChip.textContent = item.categoryLabel || CATEGORY_LABELS[item.category] || 'CoreNest';
    badges.appendChild(catChip);

    if (item.transformationHighlight) {
      const highlight = document.createElement('span');
      highlight.className = 'highlight-chip';
      highlight.textContent = item.transformationHighlight;
      badges.appendChild(highlight);
    }

    const stars = document.createElement('div');
    stars.className = 'card-stars';
    stars.setAttribute('aria-label', `${item.rating} out of 5 stars`);
    stars.textContent = renderStarsText(item.rating);

    const headline = document.createElement('h4');
    headline.className = 'card-headline';
    headline.textContent = item.headline;

    const message = document.createElement('p');
    message.className = 'card-message';
    message.textContent = item.message;

    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const dateSpan = document.createElement('span');
    dateSpan.className = 'card-date';
    dateSpan.textContent = formatDate(item.createdAt);
    footer.appendChild(dateSpan);

    if (!isSpotlight) {
      const actions = document.createElement('div');
      actions.className = 'card-actions';

      const helpfulBtn = document.createElement('button');
      helpfulBtn.type = 'button';
      helpfulBtn.className = `helpful-btn${item.viewerHasVotedHelpful ? ' is-voted' : ''}`;
      helpfulBtn.textContent = `\uD83D\uDC4D ${item.helpfulCount} Helpful`;
      helpfulBtn.addEventListener('click', () => handleHelpful(item.id));
      actions.appendChild(helpfulBtn);

      if (item.isOwner) {
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'card-action-btn';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', () => startEdit(item));
        actions.appendChild(editBtn);

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        const isConfirming = state.confirmDeleteId === item.id;
        deleteBtn.className = `card-action-btn ${isConfirming ? 'confirm-delete-btn' : 'delete-btn'}`;
        deleteBtn.textContent = isConfirming ? 'Confirm Delete' : 'Delete';
        deleteBtn.addEventListener('click', () => handleDelete(item.id));
        actions.appendChild(deleteBtn);
      }

      footer.appendChild(actions);
    }

    card.append(top, badges, stars, headline, message, footer);
    return card;
  }

  function renderSpotlights(items) {
    els.spotlightGrid.replaceChildren();
    const useCurated = !items || items.length < 3;
    const displayList = useCurated ? CURATED_SPOTLIGHTS : items.slice(0, 3);

    els.spotlightSourceBadge.textContent = useCurated
      ? 'Community Highlights'
      : 'Top Community Picks';

    displayList.forEach(item => {
      els.spotlightGrid.appendChild(buildTestimonialCard(item, { isSpotlight: true }));
    });
  }

  function renderFeed() {
    els.testimonialsGrid.replaceChildren();

    if (state.testimonials.length === 0) {
      els.emptyState.hidden = false;
      els.emptyStateText.textContent = state.search || state.selectedCategory || state.selectedRating || state.mineOnly
        ? 'Try clearing your filters or search query to see more member stories.'
        : 'Be the first CoreNest member to share your fitness transformation.';
    } else {
      els.emptyState.hidden = true;
      state.testimonials.forEach(item => {
        els.testimonialsGrid.appendChild(buildTestimonialCard(item));
      });
    }

    els.loadMoreWrap.hidden = !state.hasMore;
  }

  async function loadSpotlights() {
    try {
      const data = await apiRequest('/api/testimonials/featured');
      renderSpotlights(data.testimonials || []);
    } catch {
      renderSpotlights([]);
    }
  }

  async function loadTestimonials(reset = true) {
    if (reset) {
      state.offset = 0;
      state.testimonials = [];
    }

    const params = new URLSearchParams();
    params.set('sort', state.sort);
    params.set('limit', String(state.limit));
    params.set('offset', String(state.offset));

    if (state.selectedCategory) params.set('category', state.selectedCategory);
    if (state.selectedRating !== null) params.set('rating', String(state.selectedRating));
    if (state.search) params.set('search', state.search);
    if (state.mineOnly) params.set('mine', 'true');

    try {
      showFeedStatus('');
      const data = await apiRequest(`/api/testimonials?${params.toString()}`);
      const incoming = data.testimonials || [];
      state.testimonials = reset ? incoming : [...state.testimonials, ...incoming];
      state.hasMore = Boolean(data.pagination?.hasMore);

      renderStats(data.stats);
      renderFeed();

      const total = data.pagination?.total ?? state.testimonials.length;
      els.feedCountLabel.textContent = `Showing ${state.testimonials.length} of ${total} ${total === 1 ? 'story' : 'stories'}`;
    } catch (error) {
      showFeedStatus(error.message || 'Unable to load testimonials right now.', 'error');
    }
  }

  async function checkAuth() {
    try {
      const user = await apiRequest('/api/me');
      state.user = user;
      els.guestAuthNotice.hidden = true;
      els.myStoriesToggle.hidden = false;
      els.submitBtn.disabled = false;
      els.previewAvatar.textContent = getInitials(user.name);
      els.previewAuthor.textContent = user.name;
    } catch {
      state.user = null;
      els.guestAuthNotice.hidden = false;
      els.myStoriesToggle.hidden = true;
      els.submitBtn.disabled = false;
      els.previewAvatar.textContent = 'CN';
      els.previewAuthor.textContent = 'CoreNest Member';
    }
  }

  // Filter & Search Listeners
  els.categoryPills.addEventListener('click', event => {
    const pill = event.target.closest('.pill');
    if (!pill) return;

    els.categoryPills.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    state.selectedCategory = pill.dataset.category || '';
    loadTestimonials(true);
  });

  els.clearRatingBtn.addEventListener('click', () => {
    state.selectedRating = null;
    loadTestimonials(true);
  });

  els.sortSelect.addEventListener('change', () => {
    state.sort = els.sortSelect.value;
    loadTestimonials(true);
  });

  els.myStoriesToggle.addEventListener('click', () => {
    state.mineOnly = !state.mineOnly;
    els.myStoriesToggle.classList.toggle('active', state.mineOnly);
    loadTestimonials(true);
  });

  let searchTimer = null;
  els.searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = els.searchInput.value.trim();
      loadTestimonials(true);
    }, 260);
  });

  els.loadMoreBtn.addEventListener('click', () => {
    state.offset += state.limit;
    loadTestimonials(false);
  });

  function showFormFeedback(message, type = '') {
    els.formFeedback.textContent = message;
    els.formFeedback.className = `form-feedback ${type}`.trim();
  }

  function updateStarPicker(rating, previewOnly = false) {
    const target = Number(rating);
    const starButtons = els.starPicker.querySelectorAll('.star-btn');

    starButtons.forEach(btn => {
      const value = Number(btn.dataset.value);
      btn.classList.toggle('active', value <= target);
      if (!previewOnly) {
        btn.setAttribute('aria-checked', String(value === target));
      }
    });

    els.starPickerLabel.textContent = RATING_LABELS[target] || RATING_LABELS[5];
    if (!previewOnly) {
      state.selectedRatingInput = target;
      updateLivePreview();
    }
  }

  function updateLivePreview() {
    const rating = state.selectedRatingInput;
    const category = els.categoryInput.value;
    const role = els.roleInput.value.trim();
    const headline = els.headlineInput.value.trim();
    const highlight = els.highlightInput.value.trim();
    const message = els.messageInput.value.trim();

    els.previewStars.textContent = renderStarsText(rating);
    els.previewCategory.textContent = CATEGORY_LABELS[category] || 'CoreNest';
    els.previewGoal.textContent = role || 'Fitness Member';
    els.previewHeadline.textContent = headline || 'Your headline appears here...';
    els.previewMessage.textContent =
      message ||
      'Start typing your CoreNest story to preview how it will appear in the community feed.';

    if (highlight) {
      els.previewHighlight.hidden = false;
      els.previewHighlight.textContent = highlight;
    } else {
      els.previewHighlight.hidden = true;
      els.previewHighlight.textContent = '';
    }

    els.charCounter.textContent = `${els.messageInput.value.length} / 1000`;
  }

  function resetComposer() {
    state.editingId = null;
    els.form.reset();
    els.categoryInput.value = 'workout_generator';
    els.formModeTitle.textContent = 'Write a Testimonial';
    els.submitBtn.textContent = 'Publish Testimonial';
    els.cancelEditBtn.hidden = true;
    updateStarPicker(5);
    updateLivePreview();
  }

  function startEdit(item) {
    state.editingId = item.id;
    els.formModeTitle.textContent = 'Edit Your Testimonial';
    els.submitBtn.textContent = 'Save Changes';
    els.cancelEditBtn.hidden = false;

    els.categoryInput.value = item.category;
    els.roleInput.value = item.roleOrGoal || '';
    els.headlineInput.value = item.headline;
    els.highlightInput.value = item.transformationHighlight || '';
    els.messageInput.value = item.message;

    updateStarPicker(item.rating);
    updateLivePreview();
    showFormFeedback('');

    document.getElementById('shareSection').scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }

  async function handleHelpful(id) {
    if (!state.user) {
      showFeedStatus('Please log in to mark testimonials as helpful.', 'error');
      return;
    }

    try {
      const updated = await apiRequest(`/api/testimonials/${id}/helpful`, {
        method: 'POST',
        body: JSON.stringify({})
      });

      state.testimonials = state.testimonials.map(item =>
        item.id === id
          ? {
              ...item,
              helpfulCount: updated.helpfulCount,
              viewerHasVotedHelpful: updated.viewerHasVotedHelpful
            }
          : item
      );
      renderFeed();
    } catch (error) {
      showFeedStatus(error.message || 'Unable to update helpful vote.', 'error');
    }
  }

  async function handleDelete(id) {
    if (state.confirmDeleteId !== id) {
      state.confirmDeleteId = id;
      renderFeed();
      return;
    }

    try {
      await apiRequest(`/api/testimonials/${id}`, {
        method: 'DELETE'
      });

      state.confirmDeleteId = null;
      if (state.editingId === id) {
        resetComposer();
      }
      showFeedStatus('Your testimonial has been deleted.', 'success');
      await Promise.all([loadSpotlights(), loadTestimonials(true)]);
    } catch (error) {
      state.confirmDeleteId = null;
      showFeedStatus(error.message || 'Unable to delete testimonial.', 'error');
      renderFeed();
    }
  }

  // Interactive star rating picker
  els.starPicker.addEventListener('click', event => {
    const btn = event.target.closest('.star-btn');
    if (!btn) return;
    updateStarPicker(Number(btn.dataset.value));
  });

  els.starPicker.addEventListener('mouseover', event => {
    const btn = event.target.closest('.star-btn');
    if (!btn) return;
    updateStarPicker(Number(btn.dataset.value), true);
  });

  els.starPicker.addEventListener('mouseleave', () => {
    updateStarPicker(state.selectedRatingInput);
  });

  els.starPicker.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      updateStarPicker(Math.min(5, state.selectedRatingInput + 1));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      updateStarPicker(Math.max(1, state.selectedRatingInput - 1));
    }
  });

  [
    els.categoryInput,
    els.roleInput,
    els.headlineInput,
    els.highlightInput,
    els.messageInput
  ].forEach(input => {
    input.addEventListener('input', updateLivePreview);
    input.addEventListener('change', updateLivePreview);
  });

  els.cancelEditBtn.addEventListener('click', () => {
    resetComposer();
    showFormFeedback('');
  });

  els.form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!state.user) {
      showFormFeedback('Please log in first to publish your testimonial.', 'error');
      els.guestAuthNotice.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const payload = {
      rating: state.selectedRatingInput,
      category: els.categoryInput.value,
      roleOrGoal: els.roleInput.value.trim(),
      headline: els.headlineInput.value.trim(),
      transformationHighlight: els.highlightInput.value.trim(),
      message: els.messageInput.value.trim()
    };

    if (payload.headline.length < 3 || payload.headline.length > 120) {
      showFormFeedback('Headline must be between 3 and 120 characters.', 'error');
      els.headlineInput.focus();
      return;
    }

    if (payload.message.length < 15 || payload.message.length > 1000) {
      showFormFeedback('Your story must be between 15 and 1000 characters.', 'error');
      els.messageInput.focus();
      return;
    }

    const isEditing = state.editingId !== null;
    els.submitBtn.disabled = true;
    els.submitBtn.textContent = isEditing ? 'Saving...' : 'Publishing...';
    showFormFeedback('');

    try {
      if (isEditing) {
        await apiRequest(`/api/testimonials/${state.editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showFormFeedback('Your testimonial has been updated!', 'success');
      } else {
        await apiRequest('/api/testimonials', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showFormFeedback('Thank you! Your testimonial is now live.', 'success');
      }

      resetComposer();
      await Promise.all([loadSpotlights(), loadTestimonials(true)]);
    } catch (error) {
      showFormFeedback(error.message || 'Could not save your testimonial.', 'error');
    } finally {
      els.submitBtn.disabled = false;
      els.submitBtn.textContent = state.editingId !== null
        ? 'Save Changes'
        : 'Publish Testimonial';
    }
  });

  updateStarPicker(5);
  updateLivePreview();

  (async () => {
    await checkAuth();
    await Promise.all([loadSpotlights(), loadTestimonials(true)]);
  })();
});
