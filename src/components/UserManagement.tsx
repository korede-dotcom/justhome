"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UserPlus, Edit, Search, Users, Shield, ShieldCheck, Package, ShoppingCart, Eye, Tag, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { api, getAuthHeaders } from "@/lib/api"
import type { User, UserRole, Shop, Warehouse } from "@/pages/Dashboard"

interface UserManagementProps {
  users: User[]
  shops: Shop[]
  warehouses: Warehouse[]
  currentUser: User
  onAddUser: (userData: Omit<User, "id" | "createdAt">) => void
  onUpdateUser: (userId: string, updates: Partial<User>) => void
}

const UserManagement = ({ users, shops, warehouses, currentUser, onAddUser, onUpdateUser }: UserManagementProps) => {
  const [searchTerm, setSearchTerm] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [isAddUserOpen, setIsAddUserOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [isEditUserOpen, setIsEditUserOpen] = useState(false)

  // Product Catalog states
  const [products, setProducts] = useState<any[]>([])
  const [productSearchTerm, setProductSearchTerm] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [loading, setLoading] = useState(false)

  // Add pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [totalProducts, setTotalProducts] = useState(0)
  const [totalPages, setTotalPages] = useState(0)

  // Users pagination state
  const [usersCurrentPage, setUsersCurrentPage] = useState(1)
  const [usersPageSize, setUsersPageSize] = useState(10)
  const [totalUsers, setTotalUsers] = useState(0)
  const [usersTotalPages, setUsersTotalPages] = useState(0)
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [paginatedUsers, setPaginatedUsers] = useState<User[]>([])
  const [refreshingUsers, setRefreshingUsers] = useState(false)
  const [warehouseSearchTerm, setWarehouseSearchTerm] = useState("")

  // Warehouse assignment modal state
  const [isWarehouseAssignmentOpen, setIsWarehouseAssignmentOpen] = useState(false)
  const [selectedKeeper, setSelectedKeeper] = useState<User | null>(null)
  const [keeperWarehouses, setKeeperWarehouses] = useState<string[]>([])
  const [warehouseAssignmentSearchTerm, setWarehouseAssignmentSearchTerm] = useState("")
  const [loadingWarehouseAssignment, setLoadingWarehouseAssignment] = useState(false)

  const [newUser, setNewUser] = useState({
    username: "",
    email: "",
    fullName: "",
    role: "Attendee" as UserRole,
    shopId: "",
    warehouseId: "",
    warehouseIds: [] as string[], // For multiple warehouse selection
    isActive: true,
  })

  const roles: UserRole[] = [
    "CEO",
    "Admin",
    "Attendee",
    "Receptionist",
    "Cashier",
    "Packager",
    "Storekeeper",
    "WarehouseKeeper",
  ]

  const canManageUsers = currentUser.role === "CEO" || currentUser.role === "Admin"

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesRole = roleFilter === "all" || user.role === roleFilter
    const matchesStatus = statusFilter === "all" || (statusFilter === "active" ? user.isActive : !user.isActive)

    return matchesSearch && matchesRole && matchesStatus
  })

  const requiresShop = (role: UserRole) => {
    return ["Attendee", "Receptionist", "Packager", "Storekeeper"].includes(role)
  }

  const requiresWarehouse = (role: UserRole) => {
    return role === "WarehouseKeeper"
  }

  // Handle role change and clear warehouse/shop selections
  const handleRoleChange = (newRole: UserRole) => {
    setNewUser((prev) => ({
      ...prev,
      role: newRole,
      shopId: "",
      warehouseId: "",
      warehouseIds: [],
    }))
    // Clear warehouse search when role changes
    setWarehouseSearchTerm("")
  }

  // Filter warehouses based on search term
  const filteredWarehouses = warehouses.filter((warehouse) => {
    if (!warehouse.isActive) return false
    if (!warehouseSearchTerm.trim()) return true

    const searchLower = warehouseSearchTerm.toLowerCase()
    return (
      warehouse.name.toLowerCase().includes(searchLower) ||
      warehouse.location.toLowerCase().includes(searchLower)
    )
  })

  // Filter warehouses for assignment modal
  const filteredAssignmentWarehouses = warehouses.filter((warehouse) => {
    if (!warehouse.isActive) return false
    if (!warehouseAssignmentSearchTerm.trim()) return true

    const searchLower = warehouseAssignmentSearchTerm.toLowerCase()
    return (
      warehouse.name.toLowerCase().includes(searchLower) ||
      warehouse.location.toLowerCase().includes(searchLower)
    )
  })

  // Open warehouse assignment modal
  const handleOpenWarehouseAssignment = async (keeper: User) => {
    if (!["CEO", "Admin"].includes(currentUser.role)) {
      toast.error("Only CEO and Admin users can manage warehouse assignments")
      return
    }

    setSelectedKeeper(keeper)
    setIsWarehouseAssignmentOpen(true)
    setLoadingWarehouseAssignment(true)

    try {
      // Fetch current warehouse assignments for the keeper using the correct endpoint
      const response = await fetch(`${api.users.list}/${keeper.id}/managed-warehouses`, {
        method: 'GET',
        headers: getAuthHeaders(),
      })

      if (response.ok) {
        const data = await response.json()
        console.log('📦 Managed warehouses API response:', data)

        // Handle nested response structure: data.data.managedWarehouses
        const nestedData = data.data || data

        if ((data.status || data.success) && nestedData.managedWarehouses) {
          // Extract warehouse IDs from the managed warehouses response
          const assignedWarehouseIds = nestedData.managedWarehouses.map((w: any) => w.id)
          console.log('✅ Currently assigned warehouse IDs:', assignedWarehouseIds)
          console.log('✅ Assigned warehouse details:', nestedData.managedWarehouses.map((w: any) => ({ id: w.id, name: w.name })))
          setKeeperWarehouses(assignedWarehouseIds)
        } else {
          console.log('⚠️ No managed warehouses found in response')
          console.log('⚠️ Response structure:', { hasStatus: !!data.status, hasSuccess: !!data.success, hasData: !!data.data, hasNestedManagedWarehouses: !!(data.data && data.data.managedWarehouses) })
          setKeeperWarehouses([])
        }
      } else {
        console.log('❌ API response not OK:', response.status, response.statusText)
        // If endpoint doesn't exist or returns error, assume no warehouses assigned
        setKeeperWarehouses([])
      }
    } catch (error) {
      console.error('❌ Error fetching keeper warehouses:', error)
      setKeeperWarehouses([])
    } finally {
      setLoadingWarehouseAssignment(false)
    }
  }

  // Add warehouses to keeper
  const handleAddWarehouses = async (warehouseIds: string[]) => {
    if (!selectedKeeper || warehouseIds.length === 0) return

    try {
      setLoadingWarehouseAssignment(true)

      const response = await fetch(`${api.users.list}/${selectedKeeper.id}/add-warehouses`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ warehouseIds })
      })

      const data = await response.json()

      if (!response.ok || !data.status) {
        throw new Error(data.message || 'Failed to add warehouses')
      }

      // Update local state
      setKeeperWarehouses(prev => [...new Set([...prev, ...warehouseIds])])

      const warehouseNames = warehouses
        .filter(w => warehouseIds.includes(w.id))
        .map(w => w.name)
        .join(', ')

      toast.success(`Successfully added warehouses: ${warehouseNames}`)

    } catch (error: any) {
      console.error('Error adding warehouses:', error)
      toast.error(error.message || 'Failed to add warehouses')
    } finally {
      setLoadingWarehouseAssignment(false)
    }
  }

  // Remove warehouses from keeper
  const handleRemoveWarehouses = async (warehouseIds: string[]) => {
    if (!selectedKeeper || warehouseIds.length === 0) return

    try {
      setLoadingWarehouseAssignment(true)

      const response = await fetch(`${api.users.list}/${selectedKeeper.id}/remove-warehouses`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ warehouseIds })
      })

      const data = await response.json()

      if (!response.ok || !data.status) {
        throw new Error(data.message || 'Failed to remove warehouses')
      }

      // Update local state
      setKeeperWarehouses(prev => prev.filter(id => !warehouseIds.includes(id)))

      const warehouseNames = warehouses
        .filter(w => warehouseIds.includes(w.id))
        .map(w => w.name)
        .join(', ')

      toast.success(`Successfully removed warehouses: ${warehouseNames}`)

    } catch (error: any) {
      console.error('Error removing warehouses:', error)
      toast.error(error.message || 'Failed to remove warehouses')
    } finally {
      setLoadingWarehouseAssignment(false)
    }
  }

  // Close warehouse assignment modal
  const handleCloseWarehouseAssignment = () => {
    setIsWarehouseAssignmentOpen(false)
    setSelectedKeeper(null)
    setKeeperWarehouses([])
    setWarehouseAssignmentSearchTerm("")
  }

  // Fetch products for catalog with pagination
  const fetchProductCatalog = async (page = 1, size = 10, search = "") => {
    try {
      setLoading(true)
      
      // For Admin/CEO, use warehouse products endpoint, for shop users use shop-specific endpoint
      const endpoint = (currentUser.role === "Admin" || currentUser.role === "CEO")
        ? api.warehouses.products.all
        : currentUser.shopId
          ? api.shops.products.myShopProducts(currentUser.shopId)
          : api.warehouses.products.all

      // Add pagination and search params
      const url = new URL(endpoint)
      url.searchParams.append('page', page.toString())
      url.searchParams.append('size', size.toString())
      if (search.trim()) {
        url.searchParams.append('search', search.trim())
      }

      const res = await fetch(url.toString(), {
        method: "GET",
        headers: getAuthHeaders(),
      })

      if (!res.ok) {
        throw new Error("Failed to fetch products")
      }

      const response = await res.json()
      if (response.status && response.data) {
        setProducts(response.data.products || response.data)
        setTotalProducts(response.data.total || response.data.length)
        setTotalPages(response.data.totalPages || Math.ceil((response.data.total || response.data.length) / size))
        setCurrentPage(page)
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to fetch products")
    } finally {
      setLoading(false)
    }
  }

  // Handle pagination
  const handlePageChange = (page: number) => {
    fetchProductCatalog(page, pageSize, productSearchTerm)
  }

  // Handle search with pagination reset
  const handleSearch = (searchTerm: string) => {
    setProductSearchTerm(searchTerm)
    fetchProductCatalog(1, pageSize, searchTerm)
  }

  // Filter products for catalog
  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.name?.toLowerCase().includes(productSearchTerm.toLowerCase()) ||
                         product.category?.toLowerCase().includes(productSearchTerm.toLowerCase())
    const matchesCategory = selectedCategory === "all" || product.category === selectedCategory
    return matchesSearch && matchesCategory
  })

  // Get unique categories
  const categories = ["all", ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))]

  const handleAddUser = async () => {
    if (!newUser.username.trim() || !newUser.email.trim() || !newUser.fullName.trim()) {
      toast.error("Please fill in all required fields")
      return
    }

    if (requiresShop(newUser.role) && !newUser.shopId) {
      toast.error("Please select a shop for this role")
      return
    }

    if (requiresWarehouse(newUser.role)) {
      if (newUser.role === "WarehouseKeeper") {
        if (newUser.warehouseIds.length === 0) {
          toast.error("Please select at least one warehouse for WarehouseKeeper role")
          return
        }
      } else {
        if (!newUser.warehouseId) {
          toast.error("Please select a warehouse for this role")
          return
        }
      }
    }

    try {
      // Build clean payload with only required fields
      let userData: any = {
        username: newUser.username,
        email: newUser.email,
        fullName: newUser.fullName,
        role: newUser.role,
        isActive: newUser.isActive,
        createdBy: currentUser.username,
      }

      // Add shop assignment for shop-based roles
      if (requiresShop(newUser.role)) {
        userData.shopId = newUser.shopId
      }

      // Add warehouse assignment for warehouse-based roles
      if (requiresWarehouse(newUser.role)) {
        if (newUser.role === "WarehouseKeeper") {
          userData.warehouseIds = newUser.warehouseIds
        } else {
          userData.warehouseId = newUser.warehouseId
        }
      }

      console.log('👤 Creating user with data:', userData)

      const res = await fetch(api.users.create, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(userData),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.message || "Failed to create user")
      }

      const response = await res.json()

      // Handle the API response structure: { status, message, data }
      if (!response.status) {
        throw new Error(response.message || "Failed to create user")
      }

      toast.success("User created successfully")

      // Call the parent callback to refresh the user list
      onAddUser(userData)

      // Auto-refresh the paginated user list to show the new user
      console.log('🔄 Auto-refreshing user list after creation...')
      try {
        await fetchPaginatedUsers(1, usersPageSize) // Go to first page to see new user
        setUsersCurrentPage(1) // Reset to first page
        console.log('✅ User list refreshed successfully after creation')
      } catch (refreshError) {
        console.error('❌ Error refreshing user list after creation:', refreshError)
      }

      setNewUser({
        username: "",
        email: "",
        fullName: "",
        role: "Attendee",
        shopId: "",
        warehouseId: "",
        warehouseIds: [],
        isActive: true,
      })
      setIsAddUserOpen(false)
    } catch (err: any) {
      toast.error(err.message || "Failed to create user")
    }
  }

  const handleEditUser = (user: User) => {
    setEditingUser(user)
    setIsEditUserOpen(true)
  }

  const handleUpdateUser = () => {
    if (!editingUser) return

    onUpdateUser(editingUser.id, editingUser)
    setEditingUser(null)
    setIsEditUserOpen(false)
    toast.success("User updated successfully")
  }

  const handleToggleUserStatus = async (userId: string, isActive: boolean) => {
    try {
      setRefreshingUsers(true)

      // Find the current user to see their current status
      const currentUser = paginatedUsers.find(u => u.id === userId)

      // Debug logging
      console.log('🔄 Toggle user status:', {
        userId,
        newStatus: isActive,
        currentUserStatus: currentUser?.isActive,
        userName: currentUser?.username
      })

      // Update the user status
      console.log('📤 Sending update with isActive:', isActive)
      onUpdateUser(userId, { isActive })

      // Show success message
      toast.success(`User ${isActive ? "activated" : "deactivated"} successfully`)

      // Auto-refresh the user list to show updated status
      console.log('🔄 Auto-refreshing user list after status change...')

      // Small delay to ensure the backend update is processed
      setTimeout(async () => {
        try {
          await fetchPaginatedUsers(usersCurrentPage, usersPageSize)
          console.log('✅ User list refreshed successfully')
        } catch (refreshError) {
          console.error('❌ Error refreshing user list:', refreshError)
        } finally {
          setRefreshingUsers(false)
        }
      }, 1000)

    } catch (error) {
      console.error('❌ Error updating user status:', error)
      toast.error('Failed to update user status')
      setRefreshingUsers(false)
    }
  }

  // Helper function to format dates safely
  const formatDate = (dateString: string | Date | null | undefined) => {
    if (!dateString) return "N/A"
    try {
      const date = typeof dateString === 'string' ? new Date(dateString) : dateString
      return date.toLocaleDateString()
    } catch (error) {
      return "Invalid Date"
    }
  }

  const formatDateTime = (dateString: string | Date | null | undefined) => {
    if (!dateString) return "N/A"
    try {
      const date = typeof dateString === 'string' ? new Date(dateString) : dateString
      return {
        date: date.toLocaleDateString(),
        time: date.toLocaleTimeString()
      }
    } catch (error) {
      return { date: "Invalid Date", time: "" }
    }
  }

  // Fetch paginated users
  const fetchPaginatedUsers = async (page: number = usersCurrentPage, size: number = usersPageSize) => {
    try {
      setLoadingUsers(true)
      const res = await fetch(`${api.users.list}?page=${page}&size=${size}`, {
        method: "GET",
        headers: getAuthHeaders(),
      })

      if (!res.ok) {
        throw new Error("Failed to fetch users")
      }

      const response = await res.json()
      console.log("Users API response:", response)

      if (response.status && response.data) {
        // Handle nested data structure: response.data.data
        const usersData = response.data.data || response.data.users || response.data
        const users = Array.isArray(usersData) ? usersData : []

        setPaginatedUsers(users)
        setTotalUsers(response.data.total || users.length)
        setUsersTotalPages(Math.ceil((response.data.total || users.length) / size))

        console.log("Processed users:", users)
        console.log("Total users:", response.data.total || users.length)
      } else {
        setPaginatedUsers([])
        setTotalUsers(0)
        setUsersTotalPages(0)
      }
    } catch (err: any) {
      console.error("Error fetching users:", err)
      toast.error(err.message || "Failed to fetch users")
      setPaginatedUsers([])
      setTotalUsers(0)
      setUsersTotalPages(0)
    } finally {
      setLoadingUsers(false)
    }
  }

  // Handle users page change
  const handleUsersPageChange = (page: number) => {
    setUsersCurrentPage(page)
    fetchPaginatedUsers(page, usersPageSize)
  }

  // Handle users page size change
  const handleUsersPageSizeChange = (size: number) => {
    setUsersPageSize(size)
    setUsersCurrentPage(1)
    fetchPaginatedUsers(1, size)
  }

  // Fetch users on component mount
  useEffect(() => {
    fetchPaginatedUsers()
  }, [])

  const getRoleIcon = (role: UserRole) => {
    switch (role) {
      case "CEO":
        return <ShieldCheck className="h-4 w-4 text-purple-600" />
      case "Admin":
        return <Shield className="h-4 w-4 text-blue-600" />
      default:
        return <Users className="h-4 w-4 text-gray-600" />
    }
  }

  const getRoleBadgeColor = (role: UserRole) => {
    switch (role) {
      case "CEO":
        return "bg-purple-100 text-purple-800"
      case "Admin":
        return "bg-blue-100 text-blue-800"
      case "Attendee":
        return "bg-green-100 text-green-800"
      case "Receptionist":
        return "bg-orange-100 text-orange-800"
      case "Packager":
        return "bg-pink-100 text-pink-800"
      case "Storekeeper":
        return "bg-indigo-100 text-indigo-800"
      case "Cashier":
        return "bg-yellow-100 text-yellow-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  if (!canManageUsers) {
    return (
      <Card>
        <CardContent className="text-center py-12">
          <Shield className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-600">Access Denied</h3>
          <p className="text-gray-500">You don't have permission to manage users.</p>
        </CardContent>
      </Card>
    )
  }

  useEffect(() => {
    fetchProductCatalog(1, pageSize, "")
  }, [])

  return (
    <div className="relative">
      {/* Sticky Header */}
      <div className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
        <div className="px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-bold text-gray-900">User Management</h2>
                {refreshingUsers && (
                  <div className="flex items-center gap-2 bg-blue-50 px-3 py-1 rounded-full">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    <span className="text-sm text-blue-700">Auto-refreshing...</span>
                  </div>
                )}
              </div>
              <p className="text-gray-600">Manage system users and their permissions</p>
            </div>
          </div>
        </div>

        {/* Sticky Tabs */}
        <div className="px-4 sm:px-6 pb-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="users">User Management</TabsTrigger>
            {/* <TabsTrigger value="catalog" onClick={fetchProductCatalog}>Product Catalog - Show to Customer</TabsTrigger> */}
          </TabsList>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-4 sm:px-6 py-6">
        <Tabs defaultValue="users" className="w-full">
          {/* Hidden TabsList for functionality */}
          <TabsList className="hidden">
            <TabsTrigger value="users">User Management</TabsTrigger>
          </TabsList>

        <TabsContent value="users" className="space-y-6">
          <div className="flex items-center justify-between">
        <Dialog open={isAddUserOpen} onOpenChange={setIsAddUserOpen}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <UserPlus className="h-4 w-4 mr-2" />
              Add User
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New User</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="username">Username *</Label>
                  <Input
                    id="username"
                    value={newUser.username}
                    onChange={(e) => setNewUser((prev) => ({ ...prev, username: e.target.value }))}
                    placeholder="john_doe"
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={newUser.email}
                    onChange={(e) => setNewUser((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="john@example.com"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="fullName">Full Name *</Label>
                <Input
                  id="fullName"
                  value={newUser.fullName}
                  onChange={(e) => setNewUser((prev) => ({ ...prev, fullName: e.target.value }))}
                  placeholder="John Doe"
                />
              </div>
              <div>
                <Label htmlFor="role">Role *</Label>
                <Select
                  value={newUser.role}
                  onValueChange={(value: UserRole) => handleRoleChange(value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((role) => (
                      <SelectItem key={role} value={role}>
                        <div className="flex items-center gap-2">
                          {getRoleIcon(role)}
                          {role}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {requiresShop(newUser.role) && (
                <div>
                  <Label htmlFor="shopId">Shop *</Label>
                  <Select
                    value={newUser.shopId}
                    onValueChange={(value) => setNewUser((prev) => ({ ...prev, shopId: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Shop" />
                    </SelectTrigger>
                    <SelectContent>
                      {shops
                        .filter((shop) => shop.isActive)
                        .map((shop) => (
                          <SelectItem key={shop.id} value={shop.id}>
                            {shop.name} - {shop.location}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {requiresWarehouse(newUser.role) && (
                <div>
                  {newUser.role === "WarehouseKeeper" ? (
                    // Multiple warehouse selection for WarehouseKeeper
                    <div>
                      <Label htmlFor="warehouseIds">Warehouses * (Multiple Selection)</Label>

                      {/* Search Input */}
                      <div className="mt-2 relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                        <Input
                          placeholder="Search warehouses by name or location..."
                          value={warehouseSearchTerm}
                          onChange={(e) => setWarehouseSearchTerm(e.target.value)}
                          className="pl-10"
                        />
                      </div>

                      {/* Warehouse List */}
                      <div className="mt-2 space-y-2 max-h-40 overflow-y-auto border rounded-md p-3">
                        {filteredWarehouses.length > 0 ? (
                          filteredWarehouses.map((warehouse) => (
                            <div key={warehouse.id} className="flex items-center space-x-2">
                              <input
                                type="checkbox"
                                id={`warehouse-${warehouse.id}`}
                                checked={newUser.warehouseIds.includes(warehouse.id)}
                                onChange={(e) => {
                                  const isChecked = e.target.checked
                                  setNewUser((prev) => ({
                                    ...prev,
                                    warehouseIds: isChecked
                                      ? [...prev.warehouseIds, warehouse.id]
                                      : prev.warehouseIds.filter(id => id !== warehouse.id)
                                  }))
                                }}
                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                              />
                              <Label
                                htmlFor={`warehouse-${warehouse.id}`}
                                className="text-sm font-normal cursor-pointer"
                              >
                                {warehouse.name} - {warehouse.location}
                              </Label>
                            </div>
                          ))
                        ) : (
                          <div className="text-sm text-gray-500 text-center py-4">
                            {warehouseSearchTerm.trim()
                              ? `No warehouses found matching "${warehouseSearchTerm}"`
                              : "No active warehouses available"
                            }
                          </div>
                        )}
                      </div>

                      {/* Selection Summary */}
                      <div className="mt-2 flex items-center justify-between text-sm text-gray-600">
                        <div>
                          {newUser.warehouseIds.length > 0 && (
                            <span>Selected: {newUser.warehouseIds.length} warehouse{newUser.warehouseIds.length !== 1 ? 's' : ''}</span>
                          )}
                        </div>
                        <div>
                          {warehouseSearchTerm.trim() && (
                            <span>Showing {filteredWarehouses.length} of {warehouses.filter(w => w.isActive).length} warehouses</span>
                          )}
                        </div>
                      </div>

                      {/* Quick Actions */}
                      {filteredWarehouses.length > 1 && (
                        <div className="mt-2 flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const visibleWarehouseIds = filteredWarehouses.map(w => w.id)
                              setNewUser((prev) => ({
                                ...prev,
                                warehouseIds: [...new Set([...prev.warehouseIds, ...visibleWarehouseIds])]
                              }))
                            }}
                            className="text-xs"
                          >
                            Select All Visible
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const visibleWarehouseIds = filteredWarehouses.map(w => w.id)
                              setNewUser((prev) => ({
                                ...prev,
                                warehouseIds: prev.warehouseIds.filter(id => !visibleWarehouseIds.includes(id))
                              }))
                            }}
                            className="text-xs"
                          >
                            Deselect All Visible
                          </Button>
                          {newUser.warehouseIds.length > 0 && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setNewUser((prev) => ({
                                  ...prev,
                                  warehouseIds: []
                                }))
                              }}
                              className="text-xs text-red-600 hover:text-red-700"
                            >
                              Clear All
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    // Single warehouse selection for other roles
                    <div>
                      <Label htmlFor="warehouseId">Warehouse *</Label>
                      <Select
                        value={newUser.warehouseId}
                        onValueChange={(value) => setNewUser((prev) => ({ ...prev, warehouseId: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select Warehouse" />
                        </SelectTrigger>
                        <SelectContent>
                          {warehouses
                            .filter((warehouse) => warehouse.isActive)
                            .map((warehouse) => (
                              <SelectItem key={warehouse.id} value={warehouse.id}>
                                {warehouse.name} - {warehouse.location}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}
              <div className="flex items-center space-x-2">
                <Switch
                  id="isActive"
                  checked={newUser.isActive}
                  onCheckedChange={(checked) => setNewUser((prev) => ({ ...prev, isActive: checked }))}
                />
                <Label htmlFor="isActive">Active User</Label>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setIsAddUserOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAddUser}>Add User</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Users</p>
                <p className="text-2xl font-bold">{users.length}</p>
              </div>
              <Users className="h-8 w-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Users</p>
                <p className="text-2xl font-bold text-green-600">{users.filter((u) => u.isActive).length}</p>
              </div>
              <Shield className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Admins</p>
                <p className="text-2xl font-bold text-purple-600">
                  {users.filter((u) => u.role === "CEO" || u.role === "Admin").length}
                </p>
              </div>
              <ShieldCheck className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Staff</p>
                <p className="text-2xl font-bold text-orange-600">
                  {users.filter((u) => !["CEO", "Admin"].includes(u.role)).length}
                </p>
              </div>
              <Users className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search users..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {roles.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <CardTitle>Users ({totalUsers})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Last Login</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingUsers ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <div className="flex items-center justify-center">
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Loading users...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : !Array.isArray(paginatedUsers) || paginatedUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                      No users found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{user.fullName}</div>
                        <div className="text-sm text-gray-500">@{user.username}</div>
                        <div className="text-sm text-gray-500">{user.email}</div>
                        {user.shopId && (
                          <div className="text-xs text-blue-600">
                            Shop: {shops.find((s) => s.id === user.shopId)?.name || "Unknown"}
                          </div>
                        )}
                        {user.warehouseId && (
                          <div className="text-xs text-teal-600">
                            Warehouse: {warehouses.find((w) => w.id === user.warehouseId)?.name || "Unknown"}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getRoleBadgeColor(user.role)}>
                        <div className="flex items-center gap-1">
                          {getRoleIcon(user.role)}
                          {user.role}
                        </div>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={user.isActive}
                          onCheckedChange={(checked) => {
                            console.log('🔘 Switch onCheckedChange:', {
                              userId: user.id,
                              userName: user.username,
                              currentStatus: user.isActive,
                              newCheckedValue: checked,
                              checkedType: typeof checked
                            })
                            handleToggleUserStatus(user.id, checked)
                          }}
                          disabled={user.id === currentUser.id || refreshingUsers}
                        />
                        <span className={user.isActive ? "text-green-600" : "text-red-600"}>
                          {user.isActive ? "Active" : "Inactive"}
                        </span>
                        {refreshingUsers && (
                          <div className="flex items-center gap-1 text-blue-600">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span className="text-xs">Refreshing...</span>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div>{formatDate(user.createdAt)}</div>
                        <div className="text-gray-500">by {user.createdBy || "System"}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {user.lastLogin ? (
                        <div className="text-sm">
                          <div>{formatDate(user.lastLogin)}</div>
                          <div className="text-gray-500">
                            {(() => {
                              const dateTime = formatDateTime(user.lastLogin)
                              return typeof dateTime === 'object' ? dateTime.time : ''
                            })()}
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-400">Never</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditUser(user)}
                          disabled={user.id === currentUser.id}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        {user.role === "WarehouseKeeper" && ["CEO", "Admin"].includes(currentUser.role) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenWarehouseAssignment(user)}
                            title="Manage Warehouses"
                          >
                            <Package className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Controls */}
          <div className="flex items-center justify-between mt-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">
                Showing {((usersCurrentPage - 1) * usersPageSize) + 1} to {Math.min(usersCurrentPage * usersPageSize, totalUsers)} of {totalUsers} users
              </span>
            </div>

            <div className="flex items-center gap-4">
              {/* Page Size Selector */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Show:</span>
                <Select
                  value={usersPageSize.toString()}
                  onValueChange={(value) => handleUsersPageSizeChange(Number(value))}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5</SelectItem>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Page Navigation */}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleUsersPageChange(usersCurrentPage - 1)}
                  disabled={usersCurrentPage <= 1 || loadingUsers}
                >
                  Previous
                </Button>

                <span className="text-sm text-gray-600">
                  Page {usersCurrentPage} of {usersTotalPages}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleUsersPageChange(usersCurrentPage + 1)}
                  disabled={usersCurrentPage >= usersTotalPages || loadingUsers}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Edit User Dialog */}
      <Dialog open={isEditUserOpen} onOpenChange={setIsEditUserOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
          </DialogHeader>
          {editingUser && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="editUsername">Username</Label>
                  <Input
                    id="editUsername"
                    value={editingUser.username}
                    onChange={(e) => setEditingUser((prev) => (prev ? { ...prev, username: e.target.value } : null))}
                    disabled
                  />
                </div>
                <div>
                  <Label htmlFor="editEmail">Email</Label>
                  <Input
                    id="editEmail"
                    type="email"
                    value={editingUser.email}
                    onChange={(e) => setEditingUser((prev) => (prev ? { ...prev, email: e.target.value } : null))}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="editFullName">Full Name</Label>
                <Input
                  id="editFullName"
                  value={editingUser.fullName}
                  onChange={(e) => setEditingUser((prev) => (prev ? { ...prev, fullName: e.target.value } : null))}
                />
              </div>
              <div>
                <Label htmlFor="editRole">Role</Label>
                <Select
                  value={editingUser.role}
                  onValueChange={(value: UserRole) =>
                    setEditingUser((prev) => (prev ? { ...prev, role: value } : null))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((role) => (
                      <SelectItem key={role} value={role}>
                        <div className="flex items-center gap-2">
                          {getRoleIcon(role)}
                          {role}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="editIsActive"
                  checked={editingUser.isActive}
                  onCheckedChange={(checked) =>
                    setEditingUser((prev) => (prev ? { ...prev, isActive: checked } : null))
                  }
                />
                <Label htmlFor="editIsActive">Active User</Label>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setIsEditUserOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleUpdateUser}>Update User</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
        </TabsContent>

        {/* Product Catalog Tab */}
        <TabsContent value="catalog" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5 text-blue-600" />
                Product Catalog - Customer View
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Search and Filter */}
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                    <Input
                      placeholder="Search products..."
                      value={productSearchTerm}
                      onChange={(e) => {
                        setProductSearchTerm(e.target.value)
                        // Debounce search or trigger on Enter
                        if (e.target.value === "" || e.key === "Enter") {
                          handleSearch(e.target.value)
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleSearch(productSearchTerm)
                        }
                      }}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div>
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category === "all" ? "All Categories" : category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Product Grid */}
              {loading ? (
                <div className="text-center py-8">
                  <div className="text-gray-500">Loading products...</div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((product) => (
                    <Card key={product.id} className="border-2 border-gray-200 hover:border-blue-300 transition-colors">
                      <div className="relative">
                        <img
                          src={product.image || "/placeholder.svg?height=200&width=200"}
                          alt={product.name}
                          className="w-full h-48 object-cover rounded-t-lg"
                          onError={(e) => {
                            e.currentTarget.src = "/placeholder.svg?height=200&width=200"
                          }}
                        />
                        <div className="absolute top-2 right-2">
                          <Badge variant="outline" className="bg-white">
                            <Tag className="h-3 w-3 mr-1" />
                            {product.category || "No Category"}
                          </Badge>
                        </div>
                      </div>
                      <CardContent className="p-4">
                        <div className="space-y-3">
                          <div>
                            <h3 className="font-semibold text-lg text-gray-800">{product.name}</h3>
                            <p className="text-sm text-gray-600 line-clamp-2">{product.description}</p>
                          </div>

                          <div className="text-2xl font-bold text-green-600">
                            ₦{product.price?.toLocaleString() || "0"}
                          </div>

                          {/* Shop Stock Information */}
                          <div className="space-y-2">
                            <div className="grid grid-cols-3 gap-2 text-sm">
                              <div className="bg-blue-50 p-2 rounded text-center">
                                <div className="text-blue-600 font-medium">Assigned</div>
                                <div className="text-blue-800 font-bold">{product.assignedQuantity || 0}</div>
                              </div>
                              <div className="bg-green-50 p-2 rounded text-center">
                                <div className="text-green-600 font-medium">Available</div>
                                <div className="text-green-800 font-bold">{product.shopAvailableQuantity || 0}</div>
                              </div>
                              <div className="bg-purple-50 p-2 rounded text-center">
                                <div className="text-purple-600 font-medium">Sold</div>
                                <div className="text-purple-800 font-bold">{product.shopSoldQuantity || 0}</div>
                              </div>
                            </div>

                            {/* Stock Status */}
                            {(product.shopAvailableQuantity || 0) === 0 && (
                              <Badge variant="destructive" className="w-full justify-center">
                                Out of Stock
                              </Badge>
                            )}
                            {(product.shopAvailableQuantity || 0) > 0 && (product.shopAvailableQuantity || 0) <= 5 && (
                              <Badge variant="secondary" className="w-full justify-center bg-orange-100 text-orange-800">
                                Low Stock - {product.shopAvailableQuantity} remaining
                              </Badge>
                            )}
                            {(product.shopAvailableQuantity || 0) > 5 && (
                              <Badge variant="secondary" className="w-full justify-center bg-green-100 text-green-800">
                                In Stock
                              </Badge>
                            )}
                          </div>

                          {/* Customer Action Button */}
                          <Button
                            className="w-full"
                            disabled={(product.shopAvailableQuantity || 0) === 0}
                            variant={(product.shopAvailableQuantity || 0) === 0 ? "secondary" : "default"}
                          >
                            <ShoppingCart className="h-4 w-4 mr-2" />
                            {(product.shopAvailableQuantity || 0) === 0 ? "Out of Stock" : "Add to Cart"}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Empty State */}
              {!loading && filteredProducts.length === 0 && (
                <div className="text-center py-12">
                  <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-600">No Products Found</h3>
                  <p className="text-gray-500">
                    {products.length === 0 ? "No products available in catalog" : "No products match your search criteria"}
                  </p>
                </div>
              )}

              {/* Pagination Controls */}
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-gray-600">
                  Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalProducts)} of {totalProducts} products
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage <= 1}
                  >
                    Previous
                  </Button>
                  <span className="text-sm">
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage >= totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        </Tabs>

        {/* Warehouse Assignment Dialog */}
        <Dialog open={isWarehouseAssignmentOpen} onOpenChange={handleCloseWarehouseAssignment}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Package className="h-5 w-5 text-blue-600" />
                Manage Warehouses for {selectedKeeper?.fullName} ({selectedKeeper?.username})
                {loadingWarehouseAssignment && (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                )}
              </DialogTitle>
            </DialogHeader>

            {selectedKeeper && (
              <div className="space-y-6">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Search warehouses by name or location..."
                    value={warehouseAssignmentSearchTerm}
                    onChange={(e) => setWarehouseAssignmentSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>

                {/* Loading State */}
                {loadingWarehouseAssignment && (
                  <div className="flex flex-col items-center justify-center py-12">
                    <Loader2 className="h-12 w-12 animate-spin text-blue-600 mb-4" />
                    <div className="text-center">
                      <h4 className="text-lg font-medium text-gray-900 mb-2">Loading Warehouse Assignments</h4>
                      <p className="text-gray-600">Fetching current warehouse assignments for {selectedKeeper?.fullName}...</p>
                      <div className="mt-4 bg-blue-50 p-3 rounded-lg">
                        <p className="text-sm text-blue-700">
                          📦 Checking which warehouses are currently managed by this user
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Warehouse List */}
                {!loadingWarehouseAssignment && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-lg font-semibold">Available Warehouses</h4>
                      <div className="text-sm text-gray-600">
                        {keeperWarehouses.length} warehouse{keeperWarehouses.length !== 1 ? 's' : ''} assigned
                      </div>
                    </div>

                    {/* Debug Information - Remove in production */}
                    {process.env.NODE_ENV === 'development' && (
                      <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg text-xs">
                        <details>
                          <summary className="cursor-pointer font-medium text-yellow-800">Debug Info (Dev Only)</summary>
                          <div className="mt-2 space-y-1 text-yellow-700">
                            <div><strong>Assigned Warehouse IDs:</strong> [{keeperWarehouses.join(', ')}]</div>
                            <div><strong>Total Available Warehouses:</strong> {warehouses.length}</div>
                            <div><strong>Filtered Warehouses:</strong> {filteredAssignmentWarehouses.length}</div>
                            <div><strong>Sample Warehouse IDs:</strong> [{warehouses.slice(0, 3).map(w => w.id).join(', ')}...]</div>
                          </div>
                        </details>
                      </div>
                    )}

                    {/* Warehouse Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-96 overflow-y-auto border rounded-md p-4">
                      {filteredAssignmentWarehouses.length > 0 ? (
                        filteredAssignmentWarehouses.map((warehouse) => {
                          const isAssigned = keeperWarehouses.includes(warehouse.id)

                          // Debug logging for warehouse matching
                          if (process.env.NODE_ENV === 'development') {
                            console.log(`🔍 Warehouse ${warehouse.name} (${warehouse.id}): isAssigned = ${isAssigned}`)
                          }

                          return (
                            <div
                              key={warehouse.id}
                              className={`p-4 border-2 rounded-lg transition-all duration-200 ${
                                isAssigned
                                  ? 'bg-blue-50 border-blue-300 shadow-md'
                                  : 'bg-gray-50 border-gray-200 hover:bg-gray-100 hover:border-gray-300'
                              }`}
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <h5 className="font-medium text-gray-900">{warehouse.name}</h5>
                                    {isAssigned && (
                                      <Badge variant="default" className="text-xs bg-blue-600">
                                        Currently Assigned
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-sm text-gray-600">{warehouse.location}</p>
                                  {warehouse.description && (
                                    <p className="text-xs text-gray-500 mt-1">{warehouse.description}</p>
                                  )}
                                  {isAssigned && (
                                    <div className="mt-2 text-xs text-blue-700 bg-blue-100 px-2 py-1 rounded">
                                      ✓ This warehouse is currently managed by {selectedKeeper?.fullName}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 ml-3">
                                  {isAssigned ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleRemoveWarehouses([warehouse.id])}
                                      disabled={loadingWarehouseAssignment}
                                      className="text-red-600 hover:text-red-700 border-red-200 hover:border-red-300"
                                    >
                                      {loadingWarehouseAssignment ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        "Remove"
                                      )}
                                    </Button>
                                  ) : (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleAddWarehouses([warehouse.id])}
                                      disabled={loadingWarehouseAssignment}
                                      className="text-blue-600 hover:text-blue-700 border-blue-200 hover:border-blue-300"
                                    >
                                      {loadingWarehouseAssignment ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        "Add"
                                      )}
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        })
                      ) : (
                        <div className="col-span-full text-center py-8 text-gray-500">
                          {warehouseAssignmentSearchTerm.trim()
                            ? `No warehouses found matching "${warehouseAssignmentSearchTerm}"`
                            : "No active warehouses available"
                          }
                        </div>
                      )}
                    </div>

                    {/* Bulk Actions */}
                    {filteredAssignmentWarehouses.length > 1 && (
                      <div className="flex gap-2 pt-4 border-t">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const unassignedIds = filteredAssignmentWarehouses
                              .filter(w => !keeperWarehouses.includes(w.id))
                              .map(w => w.id)
                            if (unassignedIds.length > 0) {
                              handleAddWarehouses(unassignedIds)
                            }
                          }}
                          disabled={loadingWarehouseAssignment ||
                            filteredAssignmentWarehouses.every(w => keeperWarehouses.includes(w.id))}
                          className="text-blue-600 hover:text-blue-700"
                        >
                          Add All Visible
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const assignedIds = filteredAssignmentWarehouses
                              .filter(w => keeperWarehouses.includes(w.id))
                              .map(w => w.id)
                            if (assignedIds.length > 0) {
                              handleRemoveWarehouses(assignedIds)
                            }
                          }}
                          disabled={loadingWarehouseAssignment ||
                            filteredAssignmentWarehouses.every(w => !keeperWarehouses.includes(w.id))}
                          className="text-red-600 hover:text-red-700"
                        >
                          Remove All Visible
                        </Button>
                        {keeperWarehouses.length > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRemoveWarehouses(keeperWarehouses)}
                            disabled={loadingWarehouseAssignment}
                            className="text-red-600 hover:text-red-700"
                          >
                            Remove All Assignments
                          </Button>
                        )}
                      </div>
                    )}

                    {/* Summary */}
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <h5 className="font-medium text-gray-900 mb-3">Assignment Summary</h5>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-white p-3 rounded border">
                          <div className="text-2xl font-bold text-blue-600">{keeperWarehouses.length}</div>
                          <div className="text-sm text-gray-600">Currently Assigned</div>
                          <div className="text-xs text-gray-500 mt-1">
                            to {selectedKeeper.fullName}
                          </div>
                        </div>
                        <div className="bg-white p-3 rounded border">
                          <div className="text-2xl font-bold text-green-600">
                            {warehouses.filter(w => w.isActive && !keeperWarehouses.includes(w.id)).length}
                          </div>
                          <div className="text-sm text-gray-600">Available to Assign</div>
                          <div className="text-xs text-gray-500 mt-1">
                            active warehouses
                          </div>
                        </div>
                        <div className="bg-white p-3 rounded border">
                          <div className="text-2xl font-bold text-gray-600">
                            {warehouses.filter(w => w.isActive).length}
                          </div>
                          <div className="text-sm text-gray-600">Total Active</div>
                          <div className="text-xs text-gray-500 mt-1">
                            warehouses in system
                          </div>
                        </div>
                      </div>

                      {/* Currently Assigned Warehouses List */}
                      {keeperWarehouses.length > 0 && (
                        <div className="mt-4 pt-3 border-t">
                          <h6 className="font-medium text-gray-800 mb-2">Currently Assigned Warehouses:</h6>
                          <div className="flex flex-wrap gap-2">
                            {warehouses
                              .filter(w => keeperWarehouses.includes(w.id))
                              .map(warehouse => (
                                <Badge key={warehouse.id} variant="default" className="bg-blue-100 text-blue-800">
                                  {warehouse.name} - {warehouse.location}
                                </Badge>
                              ))
                            }
                          </div>
                        </div>
                      )}

                      {/* No Assignments Message */}
                      {keeperWarehouses.length === 0 && (
                        <div className="mt-4 pt-3 border-t">
                          <div className="text-center text-gray-500 py-2">
                            <Package className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                            <p className="text-sm">No warehouses currently assigned to {selectedKeeper.fullName}</p>
                            <p className="text-xs text-gray-400 mt-1">Use the "Add" buttons above to assign warehouses</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Dialog Actions */}
                <div className="flex justify-end gap-2 pt-4 border-t">
                  <Button variant="outline" onClick={handleCloseWarehouseAssignment}>
                    Close
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

export default UserManagement
