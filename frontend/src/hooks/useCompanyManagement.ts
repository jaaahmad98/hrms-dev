import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { companyService } from '../services/company';
import type { Company, CreateCompanyRequest, UpdateCompanyRequest } from '../types/company';

export const useCompanyManagement = (onCompaniesLoaded?: (companies: Company[]) => void) => {
  const { companyId } = useParams();
  const navigate = useNavigate();
  
  // Store navigation state in localStorage
  const getStoredCompanyId = () => {
    return localStorage.getItem('currentCompanyId');
  };
  
  const setStoredCompanyId = (id: string | null) => {
    if (id) {
      localStorage.setItem('currentCompanyId', id);
    } else {
      localStorage.removeItem('currentCompanyId');
    }
  };
  
  // Check if we're refreshing a company details page
  const isRefreshingCompanyDetails = companyId && getStoredCompanyId() === companyId;
  
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(!isRefreshingCompanyDetails); // Don't show loading if refreshing
  const [showSkeleton, setShowSkeleton] = useState(!isRefreshingCompanyDetails); // Don't show skeleton if refreshing
  const [companiesLoaded, setCompaniesLoaded] = useState(false);
  const [showOverviewSkeleton, setShowOverviewSkeleton] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingCompany, setDeletingCompany] = useState<Company | null>(null);
  
  // Company details view state
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'departments' | 'locations' | 'shifts' | 'statistics'>('overview');
  
  // If we're refreshing company details, try to restore the company from localStorage
  const getStoredCompany = () => {
    const storedCompany = localStorage.getItem('currentCompany');
    return storedCompany ? JSON.parse(storedCompany) : null;
  };
  
  const setStoredCompany = (company: Company | null) => {
    if (company) {
      localStorage.setItem('currentCompany', JSON.stringify(company));
    } else {
      localStorage.removeItem('currentCompany');
    }
  };
  
  // Command action state
  const [commandAction, setCommandAction] = useState<'create-location' | 'create-shift' | 'create-department' | null>(null);
  
  // Statistics loading state
  const [isStatisticsLoading, setIsStatisticsLoading] = useState(false);
  const [showStatisticsSkeleton, setShowStatisticsSkeleton] = useState(false);
  
  // Inline editing state
  const [isEditingCompany, setIsEditingCompany] = useState(false);
  const [editFormData, setEditFormData] = useState({
    company_name: '',
    company_address1: '',
    company_address2: '',
    company_address3: '',
    company_phone: '',
    company_email: ''
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  // Handle URL parameters for company details (no tab handling)
  useEffect(() => {
    console.log('useEffect triggered - companyId:', companyId, 'companies.length:', companies.length, 'selectedCompany:', selectedCompany?.id);
    
    if (companyId && companies.length > 0) {
      const targetCompany = companies.find(c => c.id === parseInt(companyId));
      console.log('Found target company:', targetCompany);
      
      if (targetCompany) {
        // Store the company ID and company data in localStorage
        setStoredCompanyId(companyId);
        setStoredCompany(targetCompany);
        
        // Only show loading state if this is a new company selection
        if (!selectedCompany || selectedCompany.id !== targetCompany.id) {
          console.log('Setting selected company');
          setSelectedCompany(targetCompany);
        } else {
          console.log('Same company, updating selected company');
          setSelectedCompany(targetCompany);
        }
        
        // Always default to overview tab and show skeleton
        setActiveTab('overview');
        setShowOverviewSkeleton(true);
        // Show skeleton for 0.5 seconds
        setTimeout(() => setShowOverviewSkeleton(false), 500);
      }
    } else if (!companyId && selectedCompany) {
      console.log('No companyId but have selectedCompany, clearing it');
      // If no companyId in URL but we have a selectedCompany, clear it
      setSelectedCompany(null);
      setStoredCompanyId(null);
      setStoredCompany(null);
    } else {
      console.log('No action taken - companyId:', companyId, 'companies.length:', companies.length);
    }
  }, [companyId, companies]);

  // Clear command action after it's been handled
  useEffect(() => {
    if (commandAction) {
      // Clear the command action immediately - no automatic modal opening
      setCommandAction(null);
    }
  }, [commandAction]);

  // Load companies
  const loadCompanies = async () => {
    if (companiesLoaded) {
      console.log('Companies already loaded, skipping');
      return;
    }
    
    console.log('loadCompanies called');
    
    // If we're refreshing company details, don't show loading state
    if (!isRefreshingCompanyDetails) {
      setIsLoading(true);
    }
    
    try {
      const result = await companyService.listCompanies();
      console.log('Companies loaded:', result.companies?.length, 'companies');
      if (result.companies) {
        setCompanies(result.companies);
        setCompaniesLoaded(true);
        
        // Check if we have a stored company ID and set selectedCompany immediately
        const storedCompanyId = getStoredCompanyId();
        if (storedCompanyId && companyId === storedCompanyId) {
          const targetCompany = result.companies.find(c => c.id === parseInt(storedCompanyId));
          if (targetCompany) {
            console.log('Setting selectedCompany immediately from stored ID:', targetCompany);
            setSelectedCompany(targetCompany);
            setStoredCompany(targetCompany); // Update stored company with fresh data
            setActiveTab('overview');
            setShowOverviewSkeleton(true);
            setTimeout(() => setShowOverviewSkeleton(false), 500);
          }
        }
        
        if (onCompaniesLoaded) {
          onCompaniesLoaded(result.companies);
        }
      }
    } catch (error) {
      console.error('Load companies error:', error);
      toast.error('Failed to load companies');
    } finally {
      // Add 0.5 second delay before hiding loading state
      setTimeout(() => {
        console.log('Setting isLoading to false');
        setIsLoading(false);
        setShowSkeleton(false);
      }, 500);
    }
  };

  // Initialize selectedCompany from localStorage on mount
  useEffect(() => {
    const storedCompanyId = getStoredCompanyId();
    const storedCompany = getStoredCompany();
    console.log('Checking stored company ID:', storedCompanyId);
    console.log('Checking stored company:', storedCompany);
    
    if (storedCompanyId && companyId === storedCompanyId && storedCompany) {
      // We have a stored company ID that matches the current URL and stored company data
      // This means we're refreshing the page, so we should show the company details immediately
      console.log('Found matching stored company, setting selectedCompany immediately');
      setSelectedCompany(storedCompany);
      setActiveTab('overview');
      setShowOverviewSkeleton(true);
      setTimeout(() => setShowOverviewSkeleton(false), 500);
    }
  }, []);

  useEffect(() => {
    loadCompanies();
  }, []);

  // Handle tab change (no URL navigation)
  const handleTabChange = (newTab: string) => {
    setActiveTab(newTab as 'overview' | 'users' | 'departments' | 'locations' | 'shifts' | 'statistics');
    
    // Show skeleton for statistics tab
    if (newTab === 'statistics') {
      setIsStatisticsLoading(true);
      setShowStatisticsSkeleton(true);
      
      // Simulate loading delay
      setTimeout(() => {
        setIsStatisticsLoading(false);
        setTimeout(() => setShowStatisticsSkeleton(false), 500);
      }, 300);
    }
    
    // Show skeleton for overview tab
    if (newTab === 'overview') {
      setShowOverviewSkeleton(true);
      // Show skeleton for 0.5 seconds
      setTimeout(() => setShowOverviewSkeleton(false), 500);
    }
  };

  // Handle inline editing
  const handleStartEdit = () => {
    if (selectedCompany) {
      setEditFormData({
        company_name: selectedCompany.company_name,
        company_address1: selectedCompany.company_address1,
        company_address2: selectedCompany.company_address2,
        company_address3: selectedCompany.company_address3,
        company_phone: selectedCompany.company_phone,
        company_email: selectedCompany.company_email
      });
      setEditErrors({});
      setIsEditingCompany(true);
    }
  };

  const handleCancelEdit = () => {
    setIsEditingCompany(false);
    setEditFormData({
      company_name: '',
      company_address1: '',
      company_address2: '',
      company_address3: '',
      company_phone: '',
      company_email: ''
    });
    setEditErrors({});
  };

  const handleInputChange = (field: string, value: string) => {
    setEditFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear error for this field
    if (editErrors[field]) {
      setEditErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedCompany) return;

    // Validate form
    const newErrors: Record<string, string> = {};
    if (!editFormData.company_name.trim()) {
      newErrors.company_name = 'Company name is required';
    }
    if (!editFormData.company_address1.trim()) {
      newErrors.company_address1 = 'Address line 1 is required';
    }
    if (!editFormData.company_phone.trim()) {
      newErrors.company_phone = 'Phone number is required';
    }
    if (!editFormData.company_email.trim()) {
      newErrors.company_email = 'Email address is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setEditErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await companyService.updateCompany(selectedCompany.id, editFormData as UpdateCompanyRequest);
      
      if (result.error) {
        toast.error(result.error);
      } else if (result.company) {
        // Update the selected company and companies list
        setSelectedCompany(result.company);
        setCompanies(prev => prev.map(c => c.id === selectedCompany.id ? result.company : c));
        toast.success('Company updated successfully');
        setIsEditingCompany(false);
      }
    } catch (error) {
      console.error('Update company error:', error);
      toast.error('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveCompany = async (companyData: CreateCompanyRequest | UpdateCompanyRequest) => {
    setIsSubmitting(true);
    try {
      if (editingCompany) {
        const result = await companyService.updateCompany(editingCompany.id, companyData as UpdateCompanyRequest);
        if (result.company) {
          setCompanies(prev => prev.map(c => c.id === editingCompany.id ? result.company : c));
          toast.success('Company updated successfully');
          setIsModalOpen(false);
          setEditingCompany(null);
        } else if (result.error) {
          toast.error(result.error);
        }
      } else {
        const result = await companyService.createCompany(companyData as CreateCompanyRequest);
        if (result.company) {
          setCompanies(prev => [...prev, result.company]);
          toast.success('Company created successfully');
          setIsModalOpen(false);
        } else if (result.error) {
          toast.error(result.error);
        }
      }
    } catch (error) {
      console.error('Save company error:', error);
      toast.error('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCompany = async () => {
    if (!deletingCompany) return;

    try {
      const result = await companyService.deleteCompany(deletingCompany.id);
      
      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success('Company deleted successfully');
      setCompanies(prev => prev.filter(c => c.id !== deletingCompany.id));
      setDeletingCompany(null);
    } catch (error) {
      console.error('Delete company error:', error);
      toast.error('Failed to delete company');
    }
  };

  const handleViewDetails = (company: Company) => {
    setSelectedCompany(company);
    navigate(`/company-details/${company.id}`);
  };

  const handleEditCompany = (company: Company) => {
    setEditingCompany(company);
    setIsModalOpen(true);
  };

  const handleBackToCompanies = () => {
    console.log('handleBackToCompanies called');
    setStoredCompanyId(null); // Clear stored company ID
    setStoredCompany(null); // Clear stored company data
    navigate('/companies', { replace: true });
  };

  return {
    // State
    companies,
    isLoading,
    showSkeleton,
    showOverviewSkeleton,
    isModalOpen,
    editingCompany,
    isSubmitting,
    deletingCompany,
    selectedCompany,
    activeTab,
    commandAction,
    isStatisticsLoading,
    showStatisticsSkeleton,
    isEditingCompany,
    editFormData,
    editErrors,
    
    // Actions
    loadCompanies,
    handleTabChange,
    handleStartEdit,
    handleCancelEdit,
    handleInputChange,
    handleSaveEdit,
    handleSaveCompany,
    handleDeleteCompany,
    handleViewDetails,
    handleEditCompany,
    handleBackToCompanies,
    setIsModalOpen,
    setEditingCompany,
    setDeletingCompany,
    setCommandAction
  };
};

