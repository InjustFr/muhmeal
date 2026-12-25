<script setup>
import { RouterLink } from 'vue-router';
import { ignoreWhenUnavailable } from '../../composables/unavailableClick.js';

defineProps({
    variant: { type: String, default: 'primary' },
    type: { type: String, default: 'button' },
    loading: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    href: { type: String, default: null },
    to: { type: [String, Object], default: null },
});
</script>

<template>
    <RouterLink v-if="to" :to="to" :class="['button', `button--${variant}`]"><slot /></RouterLink>
    <a v-else-if="href" :href="href" :class="['button', `button--${variant}`]"><slot /></a>
    <button v-else :type="type" :class="['button', `button--${variant}`]" :aria-disabled="disabled || loading || undefined" :aria-busy="loading || undefined" @click.capture="ignoreWhenUnavailable">
        <span v-if="loading" class="button__spinner" aria-hidden="true" />
        <slot />
    </button>
</template>

<style scoped>
.button {
    --lip-color: var(--color-border-strong);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    max-width: 100%;
    min-height: var(--target);
    padding: var(--space-2) var(--space-5);
    border: 0.125rem solid transparent;
    border-radius: var(--radius);
    box-shadow: 0 var(--lip) 0 var(--lip-color);
    font-family: var(--font-display);
    font-size: var(--font-size);
    font-weight: 600;
    text-decoration: none;
    overflow-wrap: anywhere;
    cursor: pointer;
    transition: transform 90ms ease, box-shadow 90ms ease, background var(--transition), border-color var(--transition), color var(--transition), opacity var(--transition);
}

.button:active:not([aria-disabled="true"]) { transform: translateY(var(--lip)); box-shadow: 0 0 0 var(--lip-color); }
.button[aria-disabled="true"] { opacity: 0.5; cursor: not-allowed; }

.button--primary { --lip-color: var(--color-accent-deep); background: var(--color-accent); color: var(--color-on-accent); }
.button--primary:hover:not([aria-disabled="true"]) { background: color-mix(in oklch, var(--color-accent) 90%, var(--color-surface)); }

.button--secondary { background: var(--color-surface); border-color: var(--color-border-strong); color: var(--color-ink); }
.button--secondary:hover:not([aria-disabled="true"]) { background: var(--color-hover); }

.button--danger { --lip-color: color-mix(in oklch, var(--color-danger) 55%, var(--color-surface)); background: var(--color-surface); border-color: var(--color-danger); color: var(--color-danger); }
.button--danger:hover:not([aria-disabled="true"]) { background: var(--color-danger-soft); }

.button--ghost { padding: var(--space-1) var(--space-3); border-color: transparent; background: none; box-shadow: none; color: var(--color-muted); font-family: var(--font-body); font-weight: 700; }
.button--ghost:active:not([aria-disabled="true"]) { transform: none; box-shadow: none; }
.button--ghost:hover:not([aria-disabled="true"]) { color: var(--color-ink); text-decoration: underline; text-underline-offset: 0.1875rem; }

.button__spinner { width: 0.85rem; height: 0.85rem; border: 0.125rem solid currentColor; border-right-color: transparent; border-radius: 50%; animation: button-spin 0.7s linear infinite; }

@keyframes button-spin { to { transform: rotate(360deg); } }
</style>
