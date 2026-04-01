'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { BookOpen, Users, Award, Star, Play, Clock, CheckCircle2, ArrowRight, User, Settings, Shield } from 'lucide-react'
import { PublicApiClient, Course } from '@/lib/api-client'

export default function HomePage() {
  const [isVisible, setIsVisible] = useState(false)
  const [featuredCourses, setFeaturedCourses] = useState<Course[]>([])
  const [academyStats, setAcademyStats] = useState<{
    totalStudents: string;
    coursesOffered: string;
    certifiedGraduates: string;
    successRate: string;
  } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const publicApiClient = new PublicApiClient()

  useEffect(() => {
    setIsVisible(true)
    
    const fetchLandingPageData = async () => {
      try {
        setIsLoading(true)
        setError(null)
        
        // Fetch both featured courses and academy stats with error handling
        const [courses, stats] = await Promise.all([
          publicApiClient.getFeaturedCourses().catch(error => {
            console.error('Featured courses fetch failed:', error)
            return []
          }),
          publicApiClient.getAcademyStats().catch(error => {
            console.error('Academy stats fetch failed:', error)
            return null
          })
        ])
        
        setFeaturedCourses(courses || [])
        setAcademyStats(stats)
      } catch (error) {
        console.error('Failed to fetch landing page data:', error)
        const errorMessage = error instanceof Error ? error.message : 'Failed to load page data'
        setError(errorMessage)
      } finally {
        setIsLoading(false)
      }
    }
    
    fetchLandingPageData()
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-surface-100 to-surface-200">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 glass-card border-b border-border/20">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <BookOpen className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">Tayana Academy</h1>
                <p className="text-xs text-muted-foreground">Learning Management System</p>
              </div>
            </div>
            <nav className="hidden md:flex items-center space-x-6">
              <Link href="/courses" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Courses
              </Link>
              <Link href="/certificates/verify" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Verify Certificate
              </Link>
              <div className="flex items-center space-x-2">
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button size="sm" asChild className="glass-primary">
                  <Link href="/register">Get Started</Link>
                </Button>
              </div>
            </nav>
            <div className="md:hidden">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/login">Sign In</Link>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className={`py-20 lg:py-32 transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
          <div className="container mx-auto px-4 text-center">
            <div className="max-w-4xl mx-auto space-y-8">
              <div className="space-y-4">
                <Badge variant="secondary" className="glass border-primary/30">
                  🚀 Next-Generation Learning Platform
                </Badge>
                <h1 className="text-4xl lg:text-6xl font-bold text-foreground leading-tight">
                  Master Skills with
                  <span className="text-primary"> Tayana Academy</span>
                </h1>
                <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                  Transform your career with industry-leading courses, expert instructors, and hands-on projects that prepare you for real-world challenges.
                </p>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button size="lg" className="glass-primary h-12 px-8" asChild>
                  <Link href="/register">
                    <Play className="mr-2 h-5 w-5" />
                    Start Learning Now
                  </Link>
                </Button>
                <Button size="lg" variant="secondary" className="glass h-12 px-8" asChild>
                  <Link href="/courses">
                    <BookOpen className="mr-2 h-5 w-5" />
                    Browse Courses
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Academy Stats */}
        <section className="py-16 bg-gradient-to-r from-surface-100 to-surface-200">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
              {isLoading ? (
                [...Array(4)].map((_, index) => (
                  <Card key={index} className="text-center glass-card">
                    <CardContent className="p-6">
                      <Skeleton className="h-8 w-16 mx-auto mb-2" />
                      <Skeleton className="h-4 w-20 mx-auto" />
                    </CardContent>
                  </Card>
                ))
              ) : error ? (
                <div className="col-span-full text-center py-8">
                  <div className="text-red-500 mb-4">Failed to load academy statistics</div>
                  <Button 
                    variant="outline" 
                    onClick={() => window.location.reload()}
                    className="glass"
                  >
                    Try Again
                  </Button>
                </div>
              ) : academyStats && typeof academyStats === 'object' ? (
                (() => {
                  // Safe Object.entries handling with proper validation for both strings and formatted numbers
                  const statsEntries = Object.entries(academyStats).filter(([key, value]) => {
                    return key && value !== null && value !== undefined && value !== ''
                  })
                  
                  return statsEntries.length > 0 ? (
                    statsEntries.map(([key, value], index) => (
                      <Card key={key} className={`text-center glass-card transition-all duration-500 delay-${index * 100}`}>
                        <CardContent className="p-6">
                          <div className="text-3xl font-bold text-primary">{value}</div>
                          <div className="text-sm text-muted-foreground mt-2 capitalize">
                            {key.replace(/([A-Z])/g, ' $1').trim()}
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  ) : (
                    <div className="col-span-full text-center py-8">
                      <div className="text-muted-foreground">Statistics are being updated</div>
                    </div>
                  )
                })()
              ) : (
                <div className="col-span-full text-center py-8">
                  <div className="text-muted-foreground">Statistics temporarily unavailable</div>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => window.location.reload()}
                    className="glass mt-2"
                  >
                    Refresh Page
                  </Button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Featured Courses - Real API Integration */}
        <section className="py-20">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4">Featured Courses</h2>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                Discover our most popular courses designed by industry experts to advance your career.
              </p>
            </div>

            {isLoading ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
                {[...Array(6)].map((_, index) => (
                  <Card key={index} className="glass-card">
                    <CardHeader>
                      <Skeleton className="h-4 w-3/4 mb-2" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-2/3" />
                    </CardHeader>
                    <CardContent>
                      <Skeleton className="h-32 w-full mb-4" />
                      <Skeleton className="h-3 w-1/2" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : error ? (
              <div className="text-center py-12">
                <div className="text-red-500 mb-4">{error}</div>
                <Button 
                  variant="outline" 
                  onClick={() => window.location.reload()}
                  className="glass"
                >
                  Try Again
                </Button>
              </div>
            ) : featuredCourses.length > 0 ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
                {featuredCourses.map((course) => (
                  <Card key={course.id} className="glass-card hover:scale-105 transition-transform">
                    <CardHeader>
                      <CardTitle className="line-clamp-2">{course.title}</CardTitle>
                      <CardDescription className="line-clamp-3">
                        {course.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {course.coverUrl && (
                          <div className="aspect-video bg-muted rounded-lg overflow-hidden">
                            <img 
                              src={course.coverUrl} 
                              alt={course.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <Badge variant="secondary" className="glass">
                              {course.level || 'Beginner'}
                            </Badge>
                            {course.isCertified && (
                              <Badge className="glass-primary">
                                <Award className="w-3 h-3 mr-1" />
                                Certified
                              </Badge>
                            )}
                          </div>
                          {course.priceINR && (
                            <div className="text-lg font-semibold text-primary">
                              ₹{course.priceINR.toLocaleString()}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <div className="flex items-center">
                            <Clock className="w-4 h-4 mr-1" />
                            {course.duration ? `${course.duration}h` : 'Self-paced'}
                          </div>
                          {course.enrollmentCount && (
                            <div className="flex items-center">
                              <Users className="w-4 h-4 mr-1" />
                              {course.enrollmentCount} enrolled
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="text-muted-foreground">
                  <div className="text-lg mb-2">No featured courses available yet</div>
                  <div className="text-sm mb-4">Check back soon for exciting new learning opportunities!</div>
                  <Button variant="outline" size="lg" className="glass" asChild>
                    <Link href="/courses">
                      Browse All Courses <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            )}

            {!isLoading && !error && featuredCourses.length > 0 && (
              <div className="text-center">
                <Button variant="outline" size="lg" className="glass" asChild>
                  <Link href="/courses">
                    View All Courses <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* Why Choose Tayana Academy */}
        <section className="py-20 bg-gradient-to-r from-surface-100 to-surface-200">
          <div className="container mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4">Why Choose Tayana Academy?</h2>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                Join thousands of learners who trust us to advance their careers and achieve their goals.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                {
                  icon: BookOpen,
                  title: 'Expert-Led Courses',
                  description: 'Learn from industry professionals with years of real-world experience.'
                },
                {
                  icon: Award,
                  title: 'Verified Certificates',
                  description: 'Earn internationally recognized certificates to boost your career prospects.'
                },
                {
                  icon: Users,
                  title: 'Interactive Community',
                  description: 'Connect with peers, mentors, and instructors in our vibrant learning community.'
                },
                {
                  icon: CheckCircle2,
                  title: 'Practical Projects',
                  description: 'Build real-world projects that demonstrate your skills to employers.'
                },
                {
                  icon: Clock,
                  title: 'Flexible Learning',
                  description: 'Learn at your own pace with 24/7 access to course materials and resources.'
                },
                {
                  icon: Shield,
                  title: 'Quality Guaranteed',
                  description: '30-day money-back guarantee on all courses. Learn with confidence.'
                }
              ].map((feature, index) => (
                <Card key={feature.title} className={`glass-card text-center glass-hover transition-all duration-500 delay-${index * 100}`}>
                  <CardHeader>
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4">
                      <feature.icon className="h-8 w-8 text-primary" />
                    </div>
                    <CardTitle className="text-xl">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-20">
          <div className="container mx-auto px-4">
            <Card className="glass-panel text-center max-w-4xl mx-auto border-primary/20">
              <CardContent className="p-12">
                <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4">
                  Ready to Transform Your Career?
                </h2>
                <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
                  Join Tayana Academy today and start your journey toward mastering in-demand skills with our comprehensive courses.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Button size="lg" className="glass-primary h-12 px-8" asChild>
                    <Link href="/register">
                      Get Started Now <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button size="lg" variant="outline" className="glass h-12 px-8" asChild>
                    <Link href="/admin/courses">
                      Browse Courses
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-12 bg-gradient-to-r from-surface-200 to-surface-300 border-t border-border/20">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8">
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                  <BookOpen className="h-5 w-5 text-primary" />
                </div>
                <span className="font-bold text-foreground">Tayana Academy</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Empowering learners worldwide with quality education and practical skills for the future.
              </p>
            </div>
            
            <div>
              <h4 className="font-semibold text-foreground mb-4">Learning</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/courses" className="hover:text-foreground transition-colors">All Courses</Link></li>
                <li><Link href="/certificates/verify" className="hover:text-foreground transition-colors">Verify Certificate</Link></li>
                <li><Link href="/login" className="hover:text-foreground transition-colors">Learners Login</Link></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold text-foreground mb-4">Support</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/help" className="hover:text-foreground transition-colors">Help Center</Link></li>
                <li><Link href="/contact" className="hover:text-foreground transition-colors">Contact Us</Link></li>
                <li><Link href="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold text-foreground mb-4">Academy</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/about" className="hover:text-foreground transition-colors">About Us</Link></li>
                <li><Link href="/admin/login" className="hover:text-foreground transition-colors">Staff Login</Link></li>
                <li><Link href="/careers" className="hover:text-foreground transition-colors">Careers</Link></li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-border/20 pt-8 mt-8 text-center text-sm text-muted-foreground">
            <p>&copy; 2025 Tayana Academy. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}