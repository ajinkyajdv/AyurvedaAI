list1 = [1,2,2,3,4,4,4,5]




def s(l):
    for i in range(len(l)-1):
        if l[i+1] = l[i]:
            l.remove(l[i+1])

    return l

s(list1)