import { SupabaseClient } from "@supabase/supabase-js";

export class Auth0SupabaseClient {
  private client: SupabaseClient;

  private static instance: Auth0SupabaseClient | null = null;

  private constructor() {}

  public static getInstance(): Auth0SupabaseClient {
    if (!Auth0SupabaseClient.instance) {
      Auth0SupabaseClient.instance = new Auth0SupabaseClient();
    }
    return Auth0SupabaseClient.instance;
  }

  public initializeClient(supabaseClient: SupabaseClient): void {
    if (!this.client) {
      this.client = supabaseClient;
    }
  }

  public getClient(): SupabaseClient {
    if (!this.client) {
      throw new Error(
        "Client is not initialized. Call initializeClient first."
      );
    }
    return this.client;
  }
}
