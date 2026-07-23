<script lang="ts">
	import { goto } from '$app/navigation';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import LogIn from '@lucide/svelte/icons/log-in';
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';

	import { getErrorMessage } from '$lib/api/client';
	import AuthShell from '$lib/components/layout/auth-shell.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { fieldErrors, loginSchema } from '$lib/schema';
	import { auth } from '$lib/state/auth.svelte';

	let email = $state('');
	let password = $state('');
	let errors = $state<Record<string, string>>({});
	let submitting = $state(false);

	// Someone who is already signed in has no business on this page.
	onMount(() => {
		if (auth.isAuthenticated) void goto('/', { replaceState: true });
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (submitting) return;

		const parsed = loginSchema.safeParse({ email, password });
		if (!parsed.success) {
			errors = fieldErrors(parsed.error);
			toast.error('Periksa kembali isian Anda', { description: Object.values(errors)[0] });
			return;
		}

		errors = {};
		submitting = true;
		try {
			const user = await auth.login(parsed.data.email, parsed.data.password);
			toast.success(`Selamat datang, ${user.name}`, {
				description: user.role === 'admin' ? 'Masuk sebagai Admin.' : 'Masuk sebagai Pemohon.'
			});
			await goto('/', { replaceState: true });
		} catch (err) {
			// The API knows why — wrong password, unknown account, server down.
			toast.error('Gagal masuk', { description: getErrorMessage(err) });
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head>
	<title>Masuk — SIPBB</title>
</svelte:head>

<AuthShell>
	<h2 class="font-display text-[26px] font-semibold tracking-tight">Masuk</h2>
	<p class="text-muted-foreground mt-1 text-[13.5px]">
		Gunakan akun Anda untuk melanjutkan ke sistem pengajuan.
	</p>

	<form class="mt-7 flex flex-col gap-4" onsubmit={submit} novalidate>
		<div class="space-y-1.5">
			<Label for="email">Email</Label>
			<Input
				id="email"
				type="email"
				bind:value={email}
				placeholder="nama@perusahaan.co.id"
				autocomplete="email"
				disabled={submitting}
				aria-invalid={Boolean(errors.email)}
			/>
		</div>

		<div class="space-y-1.5">
			<Label for="password">Password</Label>
			<Input
				id="password"
				type="password"
				bind:value={password}
				placeholder="Minimal 6 karakter"
				autocomplete="current-password"
				disabled={submitting}
				aria-invalid={Boolean(errors.password)}
			/>
		</div>

		<Button type="submit" size="lg" class="mt-2 w-full" disabled={submitting}>
			{#if submitting}
				<LoaderCircle class="size-4 animate-spin" />
				Memproses…
			{:else}
				<LogIn class="size-4" />
				Masuk
			{/if}
		</Button>
	</form>

	<p class="text-muted-foreground mt-5 text-center text-[13px]">
		Belum punya akun?
		<a href="/register" class="text-primary font-semibold hover:underline">Daftar di sini</a>
	</p>
</AuthShell>
