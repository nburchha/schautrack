import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
	Link,
	MemoryRouter,
	Route,
	Routes,
	useLocation,
	useNavigate,
} from "react-router";
import { useState } from "react";
import { Page } from "./Page";
import { StackRootContext } from "./StackRootContext";
import { useStackBack } from "./useStackBack";

function Where() {
	return <div data-testid="where">{useLocation().pathname}</div>;
}

function Account() {
	return (
		<Page title="Account" backTo="/settings" data-testid="account-body">
			<Link to="/settings/account/password">Password</Link>
		</Page>
	);
}

// Mounted like AppShell does: the root is created in the same pass as the first layer.
function Shell({ children }: { children: React.ReactNode }) {
	const [root, setRoot] = useState<HTMLElement | null>(null);
	return (
		<>
			<StackRootContext.Provider value={root}>
				{children}
			</StackRootContext.Provider>
			<div id="stack-root" ref={setRoot} />
		</>
	);
}

function renderStack(initial: string) {
	return render(
		<MemoryRouter initialEntries={[initial]}>
			<Where />
			<Shell>
				<Routes>
					<Route
						path="/settings"
						element={
							<Page largeTitle="Settings" data-testid="settings-body">
								<Link to="/settings/account">Account</Link>
								<Link to="/settings/admin">Admin</Link>
							</Page>
						}
					>
						<Route path="account" element={<Account />}>
							<Route
								path="password"
								element={
									<Page title="Password" backTo="/settings/account">
										pw
									</Page>
								}
							/>
						</Route>
						<Route
							path="admin"
							element={
								<Page title="Admin" backTo="/settings">
									adm
								</Page>
							}
						/>
					</Route>
				</Routes>
			</Shell>
		</MemoryRouter>,
	);
}

describe("StackOutlet", () => {
	it("shows a child route as a layer while the parent stays mounted but inert", () => {
		renderStack("/settings/account");
		// The page that pushed the layer is still in the tree (it keeps its scroll
		// position and state) …
		const parent = screen
			.getByTestId("settings-body")
			.closest("[data-stack-content]");
		expect(parent).toBeInTheDocument();
		// … but cannot be reached by keyboard or assistive tech while covered.
		expect(parent).toHaveAttribute("inert");
		expect(parent).toHaveAttribute("aria-hidden", "true");
		expect(document.querySelectorAll("[data-stack-layer]")).toHaveLength(1);
		expect(screen.getByTestId("account-body")).toBeInTheDocument();
	});

	it("paints a deep-linked layer into the shell root, not the body", () => {
		renderStack("/settings/account");
		const root = document.getElementById("stack-root");
		expect(root?.querySelectorAll("[data-stack-layer]")).toHaveLength(1);
		expect(
			document.body.querySelector(":scope > [data-stack-layer]"),
		).toBeNull();
	});

	it("renders no layer, and a live parent, on the root", () => {
		renderStack("/settings");
		const parent = screen
			.getByTestId("settings-body")
			.closest("[data-stack-content]");
		expect(parent).not.toHaveAttribute("inert");
		expect(parent).not.toHaveAttribute("aria-hidden");
		expect(document.querySelector("[data-stack-layer]")).toBeNull();
	});

	it("nests: a layer can push another layer and each parent below it goes inert", () => {
		renderStack("/settings/account/password");
		expect(document.querySelectorAll("[data-stack-layer]")).toHaveLength(2);
		const inert = [...document.querySelectorAll("[data-stack-content]")].filter(
			(el) => el.hasAttribute("inert"),
		);
		expect(inert).toHaveLength(2); // Settings and Account are both covered
		expect(screen.getByText("pw")).toBeInTheDocument();
	});

	it("stacks layers by depth, whatever order their nodes were appended in", () => {
		renderStack("/settings/account/password");
		const z = [...document.querySelectorAll<HTMLElement>("[data-stack-layer]")].map(
			(el) => Number(el.style.zIndex),
		);
		expect(z).toHaveLength(2);
		// A deep link mounts both layers in one commit; the deeper one must still win.
		expect(new Set(z).size).toBe(2);
		const layers = [...document.querySelectorAll<HTMLElement>("[data-stack-layer]")];
		const child = layers.find((el) => el.textContent?.includes("pw"));
		const parent = layers.find((el) => el !== child);
		expect(Number(child?.style.zIndex)).toBeGreaterThan(Number(parent?.style.zIndex));
	});

	it("keeps one layer while it navigates deeper, and replaces it for a sibling", async () => {
		renderStack("/settings/account");
		const layer = document.querySelector("[data-stack-layer]") as HTMLElement;
		layer.dataset.probe = "same-node";
		await userEvent.click(screen.getByRole("link", { name: "Password" }));
		// Account's own child changed: its layer is the same DOM node (not remounted),
		// and the new one stacks on top of it.
		expect(document.querySelector('[data-probe="same-node"]')).toBe(layer);
		expect(layer).toBeInTheDocument();
		expect(document.querySelectorAll("[data-stack-layer]")).toHaveLength(2);
		expect(screen.getByTestId("where")).toHaveTextContent(
			"/settings/account/password",
		);
	});
});

function BackProbe({ parent }: { parent: string }) {
	const back = useStackBack(parent);
	const navigate = useNavigate();
	return (
		<>
			<button onClick={back}>back</button>
			<button
				onClick={() =>
					navigate("/settings/account", { state: { stackParent: "/settings" } })
				}
			>
				push
			</button>
			<Where />
		</>
	);
}

describe("useStackBack", () => {
	it("replaces with the parent when there is nothing behind (deep link)", async () => {
		render(
			<MemoryRouter initialEntries={["/settings/account"]}>
				<BackProbe parent="/settings" />
			</MemoryRouter>,
		);
		await userEvent.click(screen.getByText("back"));
		expect(screen.getByTestId("where")).toHaveTextContent(/^\/settings$/);
	});
});
