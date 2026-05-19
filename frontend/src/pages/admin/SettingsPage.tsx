import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Switch } from '../../components/ui/switch';
import { Separator } from '../../components/ui/separator';
import { Badge } from '../../components/ui/badge';
import { 
  Settings, 
  User, 
  Bell, 
  Shield, 
  Database, 
  Download, 
  Trash2, 
  Save,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Info
} from 'lucide-react';
import { toast } from 'sonner';
import { SkeletonForm } from '../../components/ui/skeleton-cards';

interface UserSettings {
  email: string;
  name: string;
  notifications: {
    email: boolean;
    push: boolean;
    sms: boolean;
  };
  privacy: {
    profileVisibility: 'public' | 'private' | 'company';
    dataSharing: boolean;
    analytics: boolean;
  };
  preferences: {
    theme: 'light' | 'dark' | 'system';
    language: string;
    timezone: string;
    dateFormat: string;
  };
}

interface SystemInfo {
  version: string;
  lastBackup: string;
  totalUsers: number;
  totalCompanies: number;
  storageUsed: string;
  uptime: string;
}

const SettingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'profile' | 'notifications' | 'privacy' | 'system'>('profile');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [userSettings, setUserSettings] = useState<UserSettings>({
    email: 'admin@hrms.com',
    name: 'Administrator',
    notifications: {
      email: true,
      push: true,
      sms: false,
    },
    privacy: {
      profileVisibility: 'company',
      dataSharing: false,
      analytics: true,
    },
    preferences: {
      theme: 'system',
      language: 'en',
      timezone: 'UTC',
      dateFormat: 'MM/DD/YYYY',
    },
  });

  const [systemInfo] = useState<SystemInfo>({
    version: '1.0.0',
    lastBackup: '2024-01-15 10:30:00',
    totalUsers: 156,
    totalCompanies: 12,
    storageUsed: '2.4 GB',
    uptime: '15 days, 8 hours',
  });

  const [backupStatus, setBackupStatus] = useState<'idle' | 'backing' | 'success' | 'error'>('idle');

  // Load user settings on component mount
  useEffect(() => {
    loadUserSettings();
    loadSystemInfo();
  }, []);

  const loadUserSettings = async () => {
    setIsLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      // In real app, load from API
      toast.success('Settings loaded successfully');
    } catch (error) {
      toast.error('Failed to load settings');
    } finally {
      setIsLoading(false);
    }
  };

  const loadSystemInfo = async () => {
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 500));
      // In real app, load from API
    } catch (error) {
      console.error('Failed to load system info:', error);
    }
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      toast.success('Settings saved successfully');
    } catch (error) {
      toast.error('Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBackup = async () => {
    setBackupStatus('backing');
    try {
      // Simulate backup process
      await new Promise(resolve => setTimeout(resolve, 3000));
      setBackupStatus('success');
      toast.success('Backup completed successfully');
    } catch (error) {
      setBackupStatus('error');
      toast.error('Backup failed');
    } finally {
      setTimeout(() => setBackupStatus('idle'), 2000);
    }
  };

  const handleExportData = () => {
    toast.info('Exporting data...');
    // In real app, trigger data export
  };

  const handleClearCache = () => {
    toast.success('Cache cleared successfully');
    // In real app, clear application cache
  };


  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'privacy', label: 'Privacy & Security', icon: Shield },
    { id: 'system', label: 'System', icon: Database },
  ] as const;

  const renderProfileSettings = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Profile Information</CardTitle>
          <CardDescription>Update your personal information and preferences</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={userSettings.name}
                onChange={(e) => setUserSettings(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter your full name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                value={userSettings.email}
                onChange={(e) => setUserSettings(prev => ({ ...prev, email: e.target.value }))}
                placeholder="Enter your email"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="language">Language</Label>
              <select
                id="language"
                className="w-full px-3 py-2 border border-input bg-background rounded-md"
                value={userSettings.preferences.language}
                onChange={(e) => setUserSettings(prev => ({
                  ...prev,
                  preferences: { ...prev.preferences, language: e.target.value }
                }))}
              >
                <option value="en">English</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="timezone">Timezone</Label>
              <select
                id="timezone"
                className="w-full px-3 py-2 border border-input bg-background rounded-md"
                value={userSettings.preferences.timezone}
                onChange={(e) => setUserSettings(prev => ({
                  ...prev,
                  preferences: { ...prev.preferences, timezone: e.target.value }
                }))}
              >
                <option value="UTC">UTC</option>
                <option value="EST">Eastern Time</option>
                <option value="PST">Pacific Time</option>
                <option value="GMT">Greenwich Mean Time</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderNotificationSettings = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences</CardTitle>
          <CardDescription>Choose how you want to receive notifications</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Email Notifications</Label>
              <p className="text-sm text-muted-foreground">Receive notifications via email</p>
            </div>
            <Switch
              checked={userSettings.notifications.email}
              onCheckedChange={(checked) => setUserSettings(prev => ({
                ...prev,
                notifications: { ...prev.notifications, email: checked }
              }))}
            />
          </div>
          
          <Separator />
          
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Push Notifications</Label>
              <p className="text-sm text-muted-foreground">Receive push notifications in browser</p>
            </div>
            <Switch
              checked={userSettings.notifications.push}
              onCheckedChange={(checked) => setUserSettings(prev => ({
                ...prev,
                notifications: { ...prev.notifications, push: checked }
              }))}
            />
          </div>
          
          <Separator />
          
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>SMS Notifications</Label>
              <p className="text-sm text-muted-foreground">Receive notifications via SMS</p>
            </div>
            <Switch
              checked={userSettings.notifications.sms}
              onCheckedChange={(checked) => setUserSettings(prev => ({
                ...prev,
                notifications: { ...prev.notifications, sms: checked }
              }))}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderPrivacySettings = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Privacy & Security</CardTitle>
          <CardDescription>Manage your privacy and security settings</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Profile Visibility</Label>
            <select
              className="w-full px-3 py-2 border border-input bg-background rounded-md"
              value={userSettings.privacy.profileVisibility}
              onChange={(e) => setUserSettings(prev => ({
                ...prev,
                privacy: { ...prev.privacy, profileVisibility: e.target.value as any }
              }))}
            >
              <option value="public">Public</option>
              <option value="company">Company Only</option>
              <option value="private">Private</option>
            </select>
          </div>
          
          <Separator />
          
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Data Sharing</Label>
              <p className="text-sm text-muted-foreground">Allow data sharing for analytics</p>
            </div>
            <Switch
              checked={userSettings.privacy.dataSharing}
              onCheckedChange={(checked) => setUserSettings(prev => ({
                ...prev,
                privacy: { ...prev.privacy, dataSharing: checked }
              }))}
            />
          </div>
          
          <Separator />
          
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Analytics</Label>
              <p className="text-sm text-muted-foreground">Help improve the system with usage analytics</p>
            </div>
            <Switch
              checked={userSettings.privacy.analytics}
              onCheckedChange={(checked) => setUserSettings(prev => ({
                ...prev,
                privacy: { ...prev.privacy, analytics: checked }
              }))}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );


  const renderSystemSettings = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>System Information</CardTitle>
          <CardDescription>View system status and information</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Version</Label>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{systemInfo.version}</Badge>
                <CheckCircle className="w-4 h-4 text-green-500" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Uptime</Label>
              <p className="text-sm text-muted-foreground">{systemInfo.uptime}</p>
            </div>
            <div className="space-y-2">
              <Label>Total Users</Label>
              <p className="text-sm text-muted-foreground">{systemInfo.totalUsers}</p>
            </div>
            <div className="space-y-2">
              <Label>Total Companies</Label>
              <p className="text-sm text-muted-foreground">{systemInfo.totalCompanies}</p>
            </div>
            <div className="space-y-2">
              <Label>Storage Used</Label>
              <p className="text-sm text-muted-foreground">{systemInfo.storageUsed}</p>
            </div>
            <div className="space-y-2">
              <Label>Last Backup</Label>
              <p className="text-sm text-muted-foreground">{systemInfo.lastBackup}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>System Actions</CardTitle>
          <CardDescription>Perform system maintenance and data operations</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={handleBackup}
              disabled={backupStatus === 'backing'}
              className="flex items-center gap-2"
            >
              {backupStatus === 'backing' ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : backupStatus === 'success' ? (
                <CheckCircle className="w-4 h-4" />
              ) : backupStatus === 'error' ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <Database className="w-4 h-4" />
              )}
              {backupStatus === 'backing' ? 'Backing Up...' : 'Create Backup'}
            </Button>
            
            <Button
              variant="outline"
              onClick={handleExportData}
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export Data
            </Button>
            
            <Button
              variant="outline"
              onClick={handleClearCache}
              className="flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Clear Cache
            </Button>
          </div>
          
          <div className="p-4 bg-muted rounded-lg">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-blue-500 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium">System Health</p>
                <p className="text-sm text-muted-foreground">
                  All systems are operating normally. Last health check: 2 minutes ago.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'profile':
        return renderProfileSettings();
      case 'notifications':
        return renderNotificationSettings();
      case 'privacy':
        return renderPrivacySettings();
      case 'system':
        return renderSystemSettings();
      default:
        return renderProfileSettings();
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Settings className="w-8 h-8" />
          <div>
            <h1 className="text-3xl font-bold">Settings</h1>
            <p className="text-muted-foreground">Manage your account and system preferences</p>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar Skeleton */}
          <div className="lg:w-64 space-y-2">
            {[...Array(4)].map((_, index) => (
              <div key={index} className="h-10 w-full bg-muted animate-pulse rounded"></div>
            ))}
          </div>

          {/* Content Skeleton */}
          <div className="flex-1">
            <Card>
              <CardHeader>
                <div className="h-6 w-32 bg-muted animate-pulse rounded"></div>
                <div className="h-4 w-48 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <SkeletonForm fields={4} />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="w-8 h-8" />
        <div>
          <h1 className="text-3xl font-bold">Settings</h1>
          <p className="text-muted-foreground">Manage your account and system preferences</p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <div className="lg:w-64 space-y-2">
          {tabs.map((tab) => (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? 'secondary' : 'ghost'}
              className="w-full justify-start"
              onClick={() => setActiveTab(tab.id)}
            >
              <tab.icon className="w-4 h-4 mr-2" />
              {tab.label}
            </Button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1">
          {renderTabContent()}
          
          {/* Save Button */}
          <div className="mt-6 flex justify-end">
            <Button
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="flex items-center gap-2"
            >
              {isSaving ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {isSaving ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
