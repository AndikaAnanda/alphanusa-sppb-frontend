<script lang="ts">
	import { goto } from '$app/navigation';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PlusCircle from '@lucide/svelte/icons/circle-plus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';

	import { getErrorMessage } from '$lib/api/client';
	import type { UserPayload } from '$lib/api/users';
	import PageHead from '$lib/components/layout/page-head.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as Card from '$lib/components/ui/card';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import * as Select from '$lib/components/ui/select';
	import * as Table from '$lib/components/ui/table';
	import { fieldErrors, userFormSchema } from '$lib/schema';
	import { auth } from '$lib/state/auth.svelte';
	import { users } from '$lib/state/users.svelte';
	import type { AppUser, Role } from '$lib/types';
	import { cn } from '$lib/utils';

	// SPA with no server guard — bounce non-admins the same way /login does.
	onMount(() => {
		if (!auth.isAdmin) void goto('/', { replaceState: true });
	});

	let formOpen = $state(false);
	let editing = $state<AppUser | null>(null);
	let saving = $state(false);
	let errors = $state<Record<string, string>>({});

	let name = $state('');
	let email = $state('');
	let department = $state('');
	let whatsapp = $state('');
	let role = $state<Role>('pemohon');
	let password = $state('');

	let deleteTarget = $state<AppUser | null>(null);
	let deleting = $state(false);

	function openCreate() {
		editing = null;
		name = '';
		email = '';
		department = '';
		whatsapp = '';
		role = 'pemohon';
		password = '';
		errors = {};
		formOpen = true;
	}

	function openEdit(u: AppUser) {
		editing = u;
		name = u.name;
		email = u.email;
		department = u.department;
		// Accounts created before the column existed come back without a number;
		// the form treats that as blank and asks for one.
		whatsapp = u.whatsapp ?? '';
		role = u.role;
		password = '';
		errors = {};
		formOpen = true;
	}

	async function save() {
		if (saving) return;
		const parsed = userFormSchema.safeParse({
			name,
			email,
			department,
			whatsapp,
			role,
			password,
			isEdit: editing !== null
		});
		if (!parsed.success) {
			errors = fieldErrors(parsed.error);
			toast.error('Periksa kembali isian Anda', { description: Object.values(errors)[0] });
			return;
		}

		errors = {};
		saving = true;
		const payload: UserPayload = { name, email, department, whatsapp, role, password };
		try {
			const message = editing
				? await users.update(editing.id, payload)
				: await users.create(payload);
			toast.success(message || (editing ? 'User diperbarui.' : 'User dibuat.'));
			formOpen = false;
		} catch (err) {
			toast.error('Gagal menyimpan user', { description: getErrorMessage(err) });
		} finally {
			saving = false;
		}
	}

	async function confirmDelete() {
		if (!deleteTarget || deleting) return;
		const target = deleteTarget;
		deleting = true;
		try {
			const message = await users.remove(target.id);
			toast.success(message || `${target.name} dihapus.`);
			deleteTarget = null;
		} catch (err) {
			toast.error('Gagal menghapus user', { description: getErrorMessage(err) });
		} finally {
			deleting = false;
		}
	}
</script>

<svelte:head>
	<title>Kelola Pengguna — SIPBB</title>
</svelte:head>

<!-- Gated, not just redirected: the onMount redirect fires a frame late, so
     without this a non-admin would briefly see the whole roster. -->
{#if auth.isAdmin}
	<PageHead title="Kelola Pengguna" description="Tambah, ubah, dan hapus akun pengguna sistem.">
		{#snippet actions()}
			<Button size="sm" onclick={openCreate}>
				<PlusCircle class="size-4" />
				Tambah User
			</Button>
		{/snippet}
	</PageHead>

	{#if users.error}
		<div
			class="border-destructive/40 bg-destructive/5 mb-3.5 flex flex-wrap items-center gap-3 rounded-xl border p-3.5"
			role="alert"
		>
			<TriangleAlert class="text-destructive size-4 shrink-0" />
			<span class="flex-1 text-[13px]">{users.error}</span>
			<Button variant="outline" size="sm" onclick={() => users.reload()} disabled={users.loading}>
				<RotateCcw class="size-3.5" />
				Coba lagi
			</Button>
		</div>
	{:else if users.loading && users.list.length === 0}
		<div class="text-muted-foreground flex items-center justify-center gap-2 py-13 text-[13px]">
			<LoaderCircle class="size-4 animate-spin" />
			Memuat pengguna…
		</div>
	{:else}
		<Card.Root class="overflow-hidden p-0">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head>Nama</Table.Head>
						<Table.Head>Email</Table.Head>
						<Table.Head>WhatsApp</Table.Head>
						<Table.Head>Departemen</Table.Head>
						<Table.Head>Role</Table.Head>
						<Table.Head class="text-right">Aksi</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each users.list as u (u.id)}
						<Table.Row>
							<Table.Cell class="font-semibold">{u.name}</Table.Cell>
							<Table.Cell class="text-muted-foreground">{u.email}</Table.Cell>
							<Table.Cell class="tabular font-mono text-[12.5px]">
								{#if u.whatsapp}
									{u.whatsapp}
								{:else}
									<span class="text-muted-foreground">—</span>
								{/if}
							</Table.Cell>
							<Table.Cell>{u.department}</Table.Cell>
							<Table.Cell>
								<span
									class={cn(
										'inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold',
										u.role === 'admin'
											? 'bg-primary/10 text-primary'
											: 'bg-muted text-muted-foreground'
									)}
								>
									{u.role === 'admin' ? 'Admin' : 'Pemohon'}
								</span>
							</Table.Cell>
							<Table.Cell class="text-right">
								<div class="flex justify-end gap-1">
									<Button variant="ghost" size="icon-sm" onclick={() => openEdit(u)} title="Ubah">
										<Pencil class="size-3.5" />
										<span class="sr-only">Ubah {u.name}</span>
									</Button>
									<Button
										variant="ghost"
										size="icon-sm"
										class="hover:text-destructive"
										disabled={u.id === auth.user?.id}
										title={u.id === auth.user?.id ? 'Tidak bisa menghapus akun sendiri' : 'Hapus'}
										onclick={() => (deleteTarget = u)}
									>
										<Trash2 class="size-3.5" />
										<span class="sr-only">Hapus {u.name}</span>
									</Button>
								</div>
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Root>
	{/if}

	<!-- Create / edit form -->
	<Dialog.Root bind:open={formOpen}>
		<Dialog.Content>
			<Dialog.Header>
				<Dialog.Title>{editing ? 'Ubah User' : 'Tambah User'}</Dialog.Title>
				<Dialog.Description>
					{editing ? `Perbarui data ${editing.name}.` : 'Buat akun pengguna baru.'}
				</Dialog.Description>
			</Dialog.Header>

			<div class="flex flex-col gap-3.5">
				<div class="space-y-1.5">
					<Label for="u-name">Nama lengkap</Label>
					<Input
						id="u-name"
						bind:value={name}
						disabled={saving}
						aria-invalid={Boolean(errors.name)}
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="u-email">Email</Label>
					<Input
						id="u-email"
						type="email"
						bind:value={email}
						disabled={saving}
						aria-invalid={Boolean(errors.email)}
					/>
				</div>
				<div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
					<div class="space-y-1.5">
						<Label for="u-dept">Departemen</Label>
						<Input
							id="u-dept"
							bind:value={department}
							disabled={saving}
							aria-invalid={Boolean(errors.department)}
						/>
					</div>
					<div class="space-y-1.5">
						<Label for="u-role">Role</Label>
						<Select.Root type="single" bind:value={() => role, (v) => (role = v as Role)}>
							<Select.Trigger id="u-role" class="w-full">
								{role === 'admin' ? 'Admin' : 'Pemohon'}
							</Select.Trigger>
							<Select.Content>
								<Select.Item value="pemohon" label="Pemohon" />
								<Select.Item value="admin" label="Admin" />
							</Select.Content>
						</Select.Root>
					</div>
				</div>
				<div class="space-y-1.5">
					<Label for="u-wa">Nomor WhatsApp</Label>
					<Input
						id="u-wa"
						type="tel"
						bind:value={whatsapp}
						disabled={saving}
						placeholder="mis. 081234567890"
						autocomplete="tel"
						aria-invalid={Boolean(errors.whatsapp)}
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="u-pass">Password</Label>
					<Input
						id="u-pass"
						type="password"
						bind:value={password}
						disabled={saving}
						placeholder={editing ? 'Kosongkan jika tidak diganti' : 'Minimal 6 karakter'}
						autocomplete="new-password"
						aria-invalid={Boolean(errors.password)}
					/>
				</div>
			</div>

			<Dialog.Footer>
				<Button variant="outline" onclick={() => (formOpen = false)} disabled={saving}>Batal</Button
				>
				<Button onclick={save} disabled={saving}>
					{#if saving}
						<LoaderCircle class="size-4 animate-spin" />
						Menyimpan…
					{:else}
						Simpan
					{/if}
				</Button>
			</Dialog.Footer>
		</Dialog.Content>
	</Dialog.Root>

	<!-- Delete confirmation -->
	<Dialog.Root open={Boolean(deleteTarget)} onOpenChange={(o) => !o && (deleteTarget = null)}>
		<Dialog.Content>
			<Dialog.Header>
				<Dialog.Title>Hapus user</Dialog.Title>
				<Dialog.Description>
					Hapus <span class="text-foreground font-semibold">{deleteTarget?.name}</span>? Tindakan
					ini tidak bisa dibatalkan.
				</Dialog.Description>
			</Dialog.Header>
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (deleteTarget = null)} disabled={deleting}>
					Batal
				</Button>
				<Button
					class="bg-destructive hover:bg-destructive/90 text-white"
					onclick={confirmDelete}
					disabled={deleting}
				>
					{#if deleting}
						<LoaderCircle class="size-4 animate-spin" />
						Menghapus…
					{:else}
						<Trash2 class="size-4" />
						Hapus
					{/if}
				</Button>
			</Dialog.Footer>
		</Dialog.Content>
	</Dialog.Root>
{/if}
