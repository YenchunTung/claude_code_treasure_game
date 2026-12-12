import { useState, FormEvent } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { api, User } from '../lib/api';

interface AuthScreenProps {
  onSignedIn: (user: User) => void;
  onPlayAsGuest: () => void;
}

export function AuthScreen({ onSignedIn, onPlayAsGuest }: AuthScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent, mode: 'signin' | 'signup') => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { user } =
        mode === 'signin'
          ? await api.signin(username, password)
          : await api.signup(username, password);
      onSignedIn(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const fields = (idPrefix: string) => (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-username`} className="text-amber-900">
          Username
        </Label>
        <Input
          id={`${idPrefix}-username`}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-password`} className="text-amber-900">
          Password
        </Label>
        <Input
          id={`${idPrefix}-password`}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={idPrefix === 'signup' ? 'new-password' : 'current-password'}
          required
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-amber-100 flex flex-col items-center justify-center p-8">
      <div className="text-center mb-8">
        <h1 className="text-4xl mb-4 text-amber-900">🏴‍☠️ Treasure Hunt Game 🏴‍☠️</h1>
        <p className="text-amber-800">Sign in to save your scores, or play as a guest!</p>
      </div>

      <Card className="w-full max-w-sm bg-amber-50/90 border-2 border-amber-400 shadow-lg">
        <CardHeader>
          <CardTitle className="text-amber-900 text-xl">Welcome, treasure hunter!</CardTitle>
          <CardDescription className="text-amber-700">
            Your scores are saved to your account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="signin" onValueChange={() => setError(null)}>
            <TabsList className="w-full">
              <TabsTrigger value="signin">Sign In</TabsTrigger>
              <TabsTrigger value="signup">Sign Up</TabsTrigger>
            </TabsList>
            <TabsContent value="signin">
              <form onSubmit={(e) => handleSubmit(e, 'signin')} className="flex flex-col gap-4 mt-2">
                {fields('signin')}
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-amber-600 hover:bg-amber-700 text-white"
                >
                  {submitting ? 'Signing in...' : 'Sign In'}
                </Button>
              </form>
            </TabsContent>
            <TabsContent value="signup">
              <form onSubmit={(e) => handleSubmit(e, 'signup')} className="flex flex-col gap-4 mt-2">
                {fields('signup')}
                <p className="text-xs text-amber-600">
                  Username: 3+ characters. Password: 6+ characters.
                </p>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-amber-600 hover:bg-amber-700 text-white"
                >
                  {submitting ? 'Creating account...' : 'Sign Up'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <div className="mt-6 pt-4 border-t border-amber-300 text-center">
            <Button
              variant="outline"
              onClick={onPlayAsGuest}
              className="w-full border-amber-400 text-amber-800 hover:bg-amber-100"
            >
              🎮 Play as Guest
            </Button>
            <p className="text-xs text-amber-600 mt-2">Guest scores are not saved.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
